import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { SnapshotReadyV1 } from '@app/contracts';
import { OutboxService } from '../events/outbox/outbox.service';
import { GameweeksService } from '../modules/gameweeks/gameweeks.service';
import { PlayersService } from '../modules/players/players.service';
import { PlayerSnapshotsService } from '../modules/snapshots/player-snapshots.service';
import { SyncRunsService } from '../modules/sync-runs/sync-runs.service';
import { z } from 'zod';

type SnapshotReadyData = z.input<(typeof SnapshotReadyV1)['dataSchema']>;

const SYNC_RUN_ENDPOINT = 'daily-snapshot';
const UPDATED_SNAPSHOT_KEYS: SnapshotReadyData['updated'] = ['player_snapshots'];

export interface DailySnapshotResult {
  runId: number;
  status: 'success' | 'skipped';
  count?: number;
}

interface DailySnapshotOptions {
  force?: boolean;
}

interface ReplaceSnapshotParams {
  runId: number;
  correlationId: string;
  snapshotTime: Date;
  players: Awaited<ReturnType<PlayersService['getForSnapshot']>>;
  replaceExisting: boolean;
}

const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

@Injectable()
export class DailySnapshotJob {
  private readonly logger = new Logger(DailySnapshotJob.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly syncRunsService: SyncRunsService,
    private readonly playersService: PlayersService,
    private readonly snapshotsService: PlayerSnapshotsService,
    private readonly gameweeksService: GameweeksService,
    private readonly outboxService: OutboxService,
  ) {}

  async run(options: DailySnapshotOptions = {}): Promise<DailySnapshotResult> {
    const runId = await this.syncRunsService.start(SYNC_RUN_ENDPOINT);

    try {
      return await this.createSnapshot(runId, options.force ?? false);
    } catch (error) {
      await this.recordFailure(runId, error);
      throw error;
    }
  }

  private async createSnapshot(runId: number, force: boolean): Promise<DailySnapshotResult> {
    const snapshotTime = new Date();
    const snapshotExists = await this.snapshotsService.hasForDay(snapshotTime);

    if (snapshotExists && !force) {
      return this.recordSkipped(runId);
    }

    const players = await this.playersService.getForSnapshot();
    if (players.length === 0) {
      throw new Error('The players table is empty: run sync/bootstrap first');
    }

    const count = await this.replaceSnapshot({
      runId,
      correlationId: randomUUID(),
      snapshotTime,
      players,
      replaceExisting: snapshotExists,
    });

    this.logger.log(`Snapshot ready: ${count} players`);
    return { runId, status: 'success', count };
  }

  private replaceSnapshot(params: ReplaceSnapshotParams): Promise<number> {
    const { runId, correlationId, snapshotTime, players, replaceExisting } = params;

    return this.dataSource.transaction(async (manager: EntityManager) => {
      if (replaceExisting) {
        await this.snapshotsService.deleteForDay(snapshotTime, manager);
      }

      const createdCount = await this.snapshotsService.createFromPlayers(
        players,
        snapshotTime,
        manager,
      );

      await this.syncRunsService.finish(
        runId,
        { status: 'success', itemsCount: createdCount },
        manager,
      );
      await this.announceSnapshotReady(runId, correlationId, manager);

      return createdCount;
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
        updated: UPDATED_SNAPSHOT_KEYS,
        sync_run_id: runId,
      },
      manager,
      { correlationId },
    );
  }

  private async recordSkipped(runId: number): Promise<DailySnapshotResult> {
    await this.syncRunsService.finish(runId, { status: 'skipped' });
    this.logger.log('Snapshot for today already exists, skipping');
    return { runId, status: 'skipped' };
  }

  private async recordFailure(runId: number, error: unknown): Promise<void> {
    const message = errorMessageOf(error);
    await this.syncRunsService.finish(runId, { status: 'failed', error: message });
    this.logger.error(`daily-snapshot failed: ${message}`);
  }
}
