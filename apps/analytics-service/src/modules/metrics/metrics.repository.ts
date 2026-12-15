import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MatchRecord } from './calculators/types';
import { PlayerMetricsRow, PlayerSource } from './metrics.types';
import { bulkUpsert } from '../sync/bulk.upsert';
import { TableSpec } from '../sync/sync.types';

const PLAYER_METRICS_TABLE: TableSpec = {
  table: 'player_metrics',
  pk: ['player_id', 'as_of_gameweek'],
  stampColumn: 'computed_at',
  columns: [
    'player_id integer',
    'as_of_gameweek integer',
    'form_3 numeric',
    'form_5 numeric',
    'avg_minutes_5 numeric',
    'minutes_reliability numeric',
    'points_per_million numeric',
    'xgi_per90_5 numeric',
    'ownership_trend numeric',
    'position_rank integer',
    'score numeric',
  ],
};

const XGI_AS_FLOAT_SQL = 'expected_goal_involvements::float8 AS expected_goal_involvements';

type HistoryRow = MatchRecord & { element: number };

function groupHistoryByPlayer(rows: readonly HistoryRow[]): Map<number, MatchRecord[]> {
  const historyByPlayerId = new Map<number, MatchRecord[]>();

  for (const { element: playerId, ...match } of rows) {
    const playerHistory = historyByPlayerId.get(playerId);
    if (playerHistory) {
      playerHistory.push(match);
    } else {
      historyByPlayerId.set(playerId, [match]);
    }
  }

  return historyByPlayerId;
}

@Injectable()
export class MetricsRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findLatestComputableGameweek(): Promise<number | null> {
    const [{ lastCompletedGameweek, lastLoadedRound }] = await this.dataSource.query(`
      SELECT (
               SELECT max(event) FROM (
                 SELECT event
                 FROM fixtures_read
                 WHERE event IS NOT NULL
                 GROUP BY event
                 HAVING bool_and(finished)
               ) completed
             ) AS "lastCompletedGameweek",
             (SELECT max(round) FROM player_gameweek_stats_read) AS "lastLoadedRound"
    `);

    if (lastCompletedGameweek === null || lastLoadedRound === null) {
      return null;
    }
    return Math.min(lastCompletedGameweek, lastLoadedRound);
  }

  findPlayers(gameweek: number): Promise<PlayerSource[]> {
    return this.dataSource.query(
      `
      SELECT p.id,
             et.singular_name_short AS position,
             p.now_cost,
             COALESCE(h.total_points, 0)::int AS total_points
      FROM players_read p
      JOIN element_types_read et ON et.id = p.element_type
      LEFT JOIN (
        SELECT element, sum(total_points) AS total_points
        FROM player_gameweek_stats_read
        WHERE round <= $1
        GROUP BY element
      ) h ON h.element = p.id
    `,
      [gameweek],
    );
  }

  async findHistoryUpTo(gameweek: number): Promise<Map<number, MatchRecord[]>> {
    const rows: HistoryRow[] = await this.dataSource.query(
      `
      SELECT element, round, fixture, minutes, total_points,
             ${XGI_AS_FLOAT_SQL},
             selected
      FROM player_gameweek_stats_read
      WHERE round <= $1
      ORDER BY element, round, fixture
    `,
      [gameweek],
    );

    return groupHistoryByPlayer(rows);
  }

  upsertMetrics(rows: readonly PlayerMetricsRow[]): Promise<number> {
    return this.dataSource.transaction((manager) =>
      bulkUpsert(manager, PLAYER_METRICS_TABLE, rows),
    );
  }
}
