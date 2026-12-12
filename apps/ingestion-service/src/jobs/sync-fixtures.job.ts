import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { z } from 'zod';
import { SnapshotReadyV1 } from '@app/contracts';
import { FplApiClient } from '../clients/fpl-api/fpl-api.client';
import { OutboxService } from '../events/outbox/outbox.service';
import { FixturesService } from '../modules/fixtures/fixtures.service';
import { GameweeksService } from '../modules/gameweeks/gameweeks.service';
import { SyncRunsService } from '../modules/sync-runs/sync-runs.service';

type FixturesData = Awaited<ReturnType<FplApiClient['getFixtures']>>['data'];
type SnapshotReadyData = z.input<(typeof SnapshotReadyV1)['dataSchema']>;

export interface SyncFixturesResult {
  runId: number;
  status: 'success' | 'skipped';
  count?: number;
}

interface SyncFixturesOptions {
  force?: boolean;
}

const SYNC_RUN_ENDPOINT = 'fixtures';
const HASH_PREVIEW_LENGTH = 8;
const UPDATED_FIXTURES_KEYS: SnapshotReadyData['updated'] = ['fixtures'];

const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

@Injectable()
export class SyncFixturesJob {
  private readonly logger = new Logger(SyncFixturesJob.name);

  constructor(
    private readonly fplApiClient: FplApiClient,
    private readonly dataSource: DataSource,
    private readonly syncRunsService: SyncRunsService,
    private readonly fixturesService: FixturesService,
    private readonly outboxService: OutboxService,
    private readonly gameweeksService: GameweeksService,
  ) {}

  async run(options: SyncFixturesOptions = {}): Promise<SyncFixturesResult> {
    const runId = await this.syncRunsService.start(SYNC_RUN_ENDPOINT);
    let payloadHash: string | undefined;

    try {
      const { data, hash } = await this.fplApiClient.getFixtures();
      payloadHash = hash;

      if (!options.force && (await this.isUnchangedSinceLastSuccess(hash))) {
        return await this.recordSkipped(runId, hash);
      }

      const count = await this.storeFixtures({
        runId,
        data,
        payloadHash: hash,
        correlationId: randomUUID(),
      });

      this.logger.log(`Done: ${count} matches`);
      return { runId, status: 'success', count };
    } catch (error) {
      await this.recordFailure(runId, error, payloadHash);
      throw error;
    }
  }

  private async isUnchangedSinceLastSuccess(hash: string): Promise<boolean> {
    return hash === (await this.syncRunsService.lastSuccessHash(SYNC_RUN_ENDPOINT));
  }

  private storeFixtures(params: {
    runId: number;
    data: FixturesData;
    payloadHash: string;
    correlationId: string;
  }): Promise<number> {
    const { runId, data, payloadHash, correlationId } = params;

    return this.dataSource.transaction(async (manager) => {
      const upsertedCount = await this.fixturesService.upsertFromApi(data, manager);

      await this.syncRunsService.finish(
        runId,
        { status: 'success', itemsCount: upsertedCount, payloadHash },
        manager,
      );
      await this.announceSnapshotReady(runId, correlationId, manager);

      return upsertedCount;
    });
  }

  private async announceSnapshotReady(
    runId: number,
    correlationId: string,
    manager: EntityManager,
  ): Promise<void> {
    await this.outboxService.add(
      SnapshotReadyV1,
      {
        gameweek_number: await this.gameweeksService.currentOrNextNumber(manager),
        updated: UPDATED_FIXTURES_KEYS,
        sync_run_id: runId,
      },
      manager,
      { correlationId },
    );
  }

  private async recordSkipped(runId: number, hash: string): Promise<SyncFixturesResult> {
    await this.syncRunsService.finish(runId, { status: 'skipped', payloadHash: hash });
    this.logger.log(
      `Response has not changed (hash ${hash.slice(0, HASH_PREVIEW_LENGTH)}), sync skipped`,
    );
    return { runId, status: 'skipped' };
  }

  private async recordFailure(
    runId: number,
    error: unknown,
    payloadHash: string | undefined,
  ): Promise<void> {
    const message = errorMessageOf(error);
    await this.syncRunsService.finish(runId, { status: 'failed', error: message, payloadHash });
    this.logger.error(`sync-fixtures failed: ${message}`);
  }
}
