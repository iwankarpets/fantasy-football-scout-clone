import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { EntityManager, DataSource } from 'typeorm';
import { z } from 'zod';
import { SnapshotReadyV1 } from '@app/contracts';
import { FplApiClient } from '../clients/fpl-api/fpl-api.client';
import { OutboxService } from '../events/outbox/outbox.service';
import { ElementTypesService } from '../modules/element-types/element-types.service';
import { GameweeksService } from '../modules/gameweeks/gameweeks.service';
import { PlayersService } from '../modules/players/players.service';
import { SyncRunsService } from '../modules/sync-runs/sync-runs.service';
import { TeamsService } from '../modules/teams/teams.service';

type BootstrapData = Awaited<ReturnType<FplApiClient['getBootstrapStatic']>>['data'];
type SnapshotReadyData = z.input<(typeof SnapshotReadyV1)['dataSchema']>;

export interface BootstrapCounts {
  teams: number;
  elementTypes: number;
  gameweeks: number;
  players: number;
}

export interface SyncBootstrapResult {
  runId: number;
  status: 'success' | 'skipped';
  counts?: BootstrapCounts;
}

interface SyncBootstrapOptions {
  force?: boolean;
}

const SYNC_RUN_ENDPOINT = 'bootstrap-static';
const HASH_PREVIEW_LENGTH = 8;
const UPDATED_BOOTSTRAP_KEYS: SnapshotReadyData['updated'] = ['teams', 'gameweeks', 'players'];

const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const totalOf = (counts: BootstrapCounts): number =>
  counts.teams + counts.elementTypes + counts.gameweeks + counts.players;

@Injectable()
export class SyncBootstrapJob {
  private readonly logger = new Logger(SyncBootstrapJob.name);

  constructor(
    private readonly fplApiClient: FplApiClient,
    private readonly dataSource: DataSource,
    private readonly syncRunsService: SyncRunsService,
    private readonly teamsService: TeamsService,
    private readonly elementTypesService: ElementTypesService,
    private readonly gameweeksService: GameweeksService,
    private readonly playersService: PlayersService,
    private readonly outboxService: OutboxService,
  ) {}

  async run(options: SyncBootstrapOptions = {}): Promise<SyncBootstrapResult> {
    const runId = await this.syncRunsService.start(SYNC_RUN_ENDPOINT);
    let payloadHash: string | undefined;

    try {
      const { data, hash } = await this.fplApiClient.getBootstrapStatic();
      payloadHash = hash;

      if (!options.force && (await this.isUnchangedSinceLastSuccess(hash))) {
        return await this.recordSkipped(runId, hash);
      }

      const counts = await this.storeBootstrap({
        runId,
        data,
        payloadHash: hash,
        correlationId: randomUUID(),
      });

      this.logger.log(`Done: ${JSON.stringify(counts)}`);
      return { runId, status: 'success', counts };
    } catch (error) {
      await this.recordFailure(runId, error, payloadHash);
      throw error;
    }
  }

  private async isUnchangedSinceLastSuccess(hash: string): Promise<boolean> {
    return hash === (await this.syncRunsService.lastSuccessHash(SYNC_RUN_ENDPOINT));
  }

  private storeBootstrap(params: {
    runId: number;
    data: BootstrapData;
    payloadHash: string;
    correlationId: string;
  }): Promise<BootstrapCounts> {
    const { runId, data, payloadHash, correlationId } = params;

    return this.dataSource.transaction(async (manager) => {
      const counts = await this.upsertAll(data, manager, correlationId);

      await this.syncRunsService.finish(
        runId,
        { status: 'success', itemsCount: totalOf(counts), payloadHash },
        manager,
      );
      await this.announceSnapshotReady(runId, correlationId, manager);

      return counts;
    });
  }

  private async upsertAll(
    data: BootstrapData,
    manager: EntityManager,
    correlationId: string,
  ): Promise<BootstrapCounts> {
    return {
      teams: await this.teamsService.upsertFromApi(data.teams, manager),
      elementTypes: await this.elementTypesService.upsertFromApi(data.element_types, manager),
      gameweeks: await this.gameweeksService.upsertFromApi(data.events, manager, correlationId),
      players: await this.playersService.upsertFromApi(data.elements, manager, correlationId),
    };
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
        updated: UPDATED_BOOTSTRAP_KEYS,
        sync_run_id: runId,
      },
      manager,
      { correlationId },
    );
  }

  private async recordSkipped(runId: number, hash: string): Promise<SyncBootstrapResult> {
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
    this.logger.error(`sync-bootstrap failed: ${message}`);
  }
}
