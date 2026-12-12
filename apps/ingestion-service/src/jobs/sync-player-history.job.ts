import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { z } from 'zod';
import { SnapshotReadyV1 } from '@app/contracts';
import { FplApiClient, sleep } from '../clients/fpl-api/fpl-api.client';
import { OutboxService } from '../events/outbox/outbox.service';
import { GameweeksService } from '../modules/gameweeks/gameweeks.service';
import { PlayerGameweekStatsService } from '../modules/player-gameweek-stats/player-gameweek-stats.service';
import { PlayersService } from '../modules/players/players.service';
import { SyncRunsService } from '../modules/sync-runs/sync-runs.service';

type SnapshotReadyData = z.input<(typeof SnapshotReadyV1)['dataSchema']>;

export interface SyncPlayerHistoryOptions {
  playerIds?: number[];
  limit?: number;
  onlyNewMatches?: boolean;
  days?: number;
}

interface CompletionPatch {
  status: 'success' | 'failed';
  itemsCount: number;
  error?: string;
}

interface FetchOutcome {
  rows: number;
  failedIds: number[];
  aborted: boolean;
}

const SYNC_RUN_ENDPOINT = 'element-summary';
const MAX_CONSECUTIVE_FAILURES = 3;
const DEFAULT_NEW_MATCHES_DAYS = 3;
const PROGRESS_LOG_INTERVAL = 50;
const MAX_FAILED_IDS_IN_ERROR = 20;
const UPDATED_HISTORY_KEYS: SnapshotReadyData['updated'] = ['player_history'];

const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const abortedMessage = (failedIds: readonly number[]): string =>
  `Aborted: ${MAX_CONSECUTIVE_FAILURES} consecutive errors. Skipped: ${failedIds.join(', ')}`;

const partialFailureMessage = (failedIds: readonly number[], totalPlayers: number): string =>
  `Failed to fetch ${failedIds.length} out of ${totalPlayers} players: ` +
  failedIds.slice(0, MAX_FAILED_IDS_IN_ERROR).join(', ');

@Injectable()
export class SyncPlayerHistoryJob {
  private readonly logger = new Logger(SyncPlayerHistoryJob.name);
  private isRunning = false;

  constructor(
    private readonly fplApiClient: FplApiClient,
    private readonly dataSource: DataSource,
    private readonly syncRunsService: SyncRunsService,
    private readonly playersService: PlayersService,
    private readonly statsService: PlayerGameweekStatsService,
    private readonly outboxService: OutboxService,
    private readonly gameweeksService: GameweeksService,
  ) {}

  async start(
    options: SyncPlayerHistoryOptions = {},
  ): Promise<{ runId: number; status: 'started' }> {
    this.claimExclusiveRun();

    try {
      const runId = await this.syncRunsService.start(SYNC_RUN_ENDPOINT);
      void this.execute(runId, options).finally(() => this.releaseExclusiveRun());
      return { runId, status: 'started' };
    } catch (error) {
      this.releaseExclusiveRun();
      throw error;
    }
  }

  async run(options: SyncPlayerHistoryOptions = {}): Promise<{ runId: number }> {
    this.claimExclusiveRun();

    try {
      const runId = await this.syncRunsService.start(SYNC_RUN_ENDPOINT);
      await this.execute(runId, options);
      return { runId };
    } finally {
      this.releaseExclusiveRun();
    }
  }

  private claimExclusiveRun(): void {
    if (this.isRunning) {
      throw new Error('sync-player-history is already running');
    }
    this.isRunning = true;
  }

  private releaseExclusiveRun(): void {
    this.isRunning = false;
  }

  private async execute(runId: number, options: SyncPlayerHistoryOptions): Promise<void> {
    try {
      const correlationId = randomUUID();
      const playerIds = await this.resolvePlayerIds(options);
      if (playerIds.length === 0) {
        this.logger.log('No players to fetch history for');
      }

      const outcome = await this.fetchAndStoreHistories(playerIds);
      await this.completeRun(runId, correlationId, outcome, playerIds.length);
    } catch (error) {
      await this.recordUnexpectedFailure(runId, error);
    }
  }

  private async resolvePlayerIds(options: SyncPlayerHistoryOptions): Promise<number[]> {
    const playerIds = await this.selectPlayerIds(options);
    return options.limit ? playerIds.slice(0, options.limit) : playerIds;
  }

  private async selectPlayerIds(options: SyncPlayerHistoryOptions): Promise<number[]> {
    if (options.playerIds) {
      return options.playerIds;
    }
    if (options.onlyNewMatches) {
      return this.playersService.getIdsWithNewMatches(options.days ?? DEFAULT_NEW_MATCHES_DAYS);
    }
    return this.playersService.getAllIds();
  }

  private async fetchAndStoreHistories(playerIds: readonly number[]): Promise<FetchOutcome> {
    let rows = 0;
    let consecutiveFailures = 0;
    const failedIds: number[] = [];

    for (const [index, playerId] of playerIds.entries()) {
      try {
        rows += await this.fetchAndStoreHistory(playerId);
        consecutiveFailures = 0;
      } catch (error) {
        failedIds.push(playerId);
        consecutiveFailures += 1;
        this.logger.warn(`element-summary/${playerId}: ${errorMessageOf(error)}`);
        if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          return { rows, failedIds, aborted: true };
        }
      }

      this.logProgress(index + 1, playerIds.length);
      await sleep(this.fplApiClient.requestDelayMs);
    }

    return { rows, failedIds, aborted: false };
  }

  private async fetchAndStoreHistory(playerId: number): Promise<number> {
    const { data } = await this.fplApiClient.getElementSummary(playerId);
    return this.statsService.upsertFromApi(data.history);
  }

  private logProgress(processedCount: number, totalCount: number): void {
    if (processedCount % PROGRESS_LOG_INTERVAL === 0) {
      this.logger.log(`Processed ${processedCount}/${totalCount} players`);
    }
  }

  private async completeRun(
    runId: number,
    correlationId: string,
    { rows, failedIds, aborted }: FetchOutcome,
    totalPlayers: number,
  ): Promise<void> {
    if (aborted) {
      const error = abortedMessage(failedIds);
      await this.finishRun(runId, { status: 'failed', itemsCount: rows, error }, correlationId);
      this.logger.error(error);
      return;
    }

    if (failedIds.length > 0) {
      const error = partialFailureMessage(failedIds, totalPlayers);
      await this.finishRun(runId, { status: 'failed', itemsCount: rows, error }, correlationId);
      this.logger.error(error);
      return;
    }

    await this.finishRun(runId, { status: 'success', itemsCount: rows }, correlationId);
    this.logger.log(`Done: ${totalPlayers} players, ${rows} rows`);
  }

  private async finishRun(
    runId: number,
    patch: CompletionPatch,
    correlationId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await this.syncRunsService.finish(runId, patch, manager);

      if (patch.itemsCount > 0) {
        await this.outboxService.add(
          SnapshotReadyV1,
          {
            gameweek_number: await this.gameweeksService.currentOrNextNumber(manager),
            updated: UPDATED_HISTORY_KEYS,
            sync_run_id: runId,
          },
          manager,
          { correlationId },
        );
      }
    });
  }

  private async recordUnexpectedFailure(runId: number, error: unknown): Promise<void> {
    const message = errorMessageOf(error);
    await this.syncRunsService.finish(runId, { status: 'failed', error: message });
    this.logger.error(`sync-player-history failed: ${message}`);
  }
}
