import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  IngestionApiClient,
  MAX_ROUND_SPAN,
} from '../../clients/ingestion-api/ingestion-api.client';
import { bulkUpsert } from './bulk.upsert';
import {
  ELEMENT_TYPES,
  FIXTURES,
  GAMEWEEKS,
  PLAYER_GAMEWEEK_STATS,
  PLAYERS,
  TEAMS,
} from './sync.tables';
import { HistorySyncResult, SyncResult, SyncScope } from './sync.types';

interface RoundRange {
  start: number;
  end: number;
}

const FIRST_ROUND = 1;
const REFERENCE_UPDATE_KEYS: readonly string[] = ['teams', 'gameweeks', 'players', 'fixtures'];
const HISTORY_UPDATE_KEY = 'player_history';

const NOTHING_SYNCED: HistorySyncResult = { rows: 0, from: null, to: null };

const LAST_SYNCABLE_GAMEWEEK_SQL = `
  SELECT max(id) AS "gameweek" FROM gameweeks_read WHERE finished OR is_current`;

const LAST_LOADED_ROUND_SQL = `
  SELECT max(round) AS "round" FROM player_gameweek_stats_read`;

export function scopeFromUpdated(updated: readonly string[]): SyncScope {
  return {
    reference: REFERENCE_UPDATE_KEYS.some((key) => updated.includes(key)),
    history: updated.includes(HISTORY_UPDATE_KEY),
  };
}

function resolveHistoryStartRound(lastLoadedRound: number | null, fullHistory: boolean): number {
  if (fullHistory || lastLoadedRound === null) {
    return FIRST_ROUND;
  }
  return Math.max(FIRST_ROUND, lastLoadedRound - 1);
}

function splitIntoRoundRanges(fromRound: number, toRound: number): RoundRange[] {
  const ranges: RoundRange[] = [];
  for (let start = fromRound; start <= toRound; start += MAX_ROUND_SPAN) {
    ranges.push({ start, end: Math.min(toRound, start + MAX_ROUND_SPAN - 1) });
  }
  return ranges;
}

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);
  private previousSync: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly dataSource: DataSource,
    private readonly ingestionClient: IngestionApiClient,
  ) {}

  run(scope: SyncScope): Promise<SyncResult> {
    const sync = this.previousSync.then(() => this.performSync(scope));
    this.previousSync = sync.catch(() => undefined);
    return sync;
  }

  private async performSync(scope: SyncScope): Promise<SyncResult> {
    const startedAt = Date.now();
    const result: SyncResult = { durationMs: 0 };

    if (scope.reference) {
      result.reference = await this.syncReference();
    }
    if (scope.history) {
      result.history = await this.syncHistory(scope.fullHistory ?? false);
    }

    result.durationMs = Date.now() - startedAt;
    this.logger.log(`sync finished: ${JSON.stringify(result)}`);
    return result;
  }

  private async syncReference(): Promise<Record<string, number>> {
    const [elementTypes, teams, gameweeks, players, fixtures] = await Promise.all([
      this.ingestionClient.elementTypes(),
      this.ingestionClient.teams(),
      this.ingestionClient.gameweeks(),
      this.ingestionClient.players(),
      this.ingestionClient.fixtures(),
    ]);

    return this.dataSource.transaction(async (manager) => ({
      element_types: await bulkUpsert(manager, ELEMENT_TYPES, elementTypes),
      teams: await bulkUpsert(manager, TEAMS, teams),
      gameweeks: await bulkUpsert(manager, GAMEWEEKS, gameweeks),
      players: await bulkUpsert(manager, PLAYERS, players),
      fixtures: await bulkUpsert(manager, FIXTURES, fixtures),
    }));
  }

  private async syncHistory(fullHistory: boolean): Promise<HistorySyncResult> {
    const lastSyncableGameweek = await this.findLastSyncableGameweek();
    if (lastSyncableGameweek === null) {
      return NOTHING_SYNCED;
    }

    const lastLoadedRound = await this.findLastLoadedRound();
    const fromRound = resolveHistoryStartRound(lastLoadedRound, fullHistory);
    if (fromRound > lastSyncableGameweek) {
      return NOTHING_SYNCED;
    }

    let rows = 0;
    for (const range of splitIntoRoundRanges(fromRound, lastSyncableGameweek)) {
      rows += await this.loadRoundRange(range);
    }
    return { rows, from: fromRound, to: lastSyncableGameweek };
  }

  private async loadRoundRange({ start, end }: RoundRange): Promise<number> {
    const stats = await this.ingestionClient.playerStats(start, end);
    return this.dataSource.transaction((manager: EntityManager) =>
      bulkUpsert(manager, PLAYER_GAMEWEEK_STATS, stats),
    );
  }

  private async findLastSyncableGameweek(): Promise<number | null> {
    const [{ gameweek }] = await this.dataSource.query(LAST_SYNCABLE_GAMEWEEK_SQL);
    return gameweek;
  }

  private async findLastLoadedRound(): Promise<number | null> {
    const [{ round }] = await this.dataSource.query(LAST_LOADED_ROUND_SQL);
    return round;
  }
}
