import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ReportPayload, ReportPlayer, StoredReport } from './reports.types';

const REPORT_COLUMNS = 'id, gameweek_number, generated_at, status, payload';

const FIXTURE_NOT_FINISHED_CONDITION = 'finished IS NOT TRUE AND finished_provisional IS NOT TRUE';

const PLAYERS_WITH_METRICS_SQL = `
  WITH latest_metrics AS (
    SELECT MAX(as_of_gameweek) AS gameweek FROM player_metrics
  ),
  team_fixtures AS (
    SELECT side.team_id, side.difficulty
      FROM fixtures_read
     CROSS JOIN LATERAL (
       VALUES (team_h, team_h_difficulty), (team_a, team_a_difficulty)
     ) AS side(team_id, difficulty)
     WHERE event = $1 AND ${FIXTURE_NOT_FINISHED_CONDITION}
  ),
  team_next AS (
    SELECT team_id, COUNT(*)::int AS matches, AVG(difficulty)::float8 AS difficulty
      FROM team_fixtures
     GROUP BY team_id
  )
  SELECT p.id, p.web_name,
         t.short_name AS team_short_name,
         et.singular_name_short AS position,
         p.now_cost, p.status,
         m.score::float8 AS score,
         m.form_5::float8 AS form_5,
         p.selected_by_percent::float8 AS ownership_pct,
         tn.difficulty AS next_difficulty,
         COALESCE(tn.matches, 0) AS next_matches
    FROM players_read p
    JOIN teams_read t ON t.id = p.team
    JOIN element_types_read et ON et.id = p.element_type
   CROSS JOIN latest_metrics lm
    LEFT JOIN player_metrics m
           ON m.player_id = p.id
          AND m.as_of_gameweek = lm.gameweek
    LEFT JOIN team_next tn ON tn.team_id = p.team`;

const UPSERT_REPORT_SQL = `
  INSERT INTO gameweek_reports (gameweek_number, status, payload)
  VALUES ($1, 'ready', $2::jsonb)
  ON CONFLICT (gameweek_number) DO UPDATE
    SET status = 'ready', payload = EXCLUDED.payload, generated_at = now()
  RETURNING ${REPORT_COLUMNS}`;

@Injectable()
export class ReportsRepository {
  constructor(private readonly dataSource: DataSource) {}

  findTargetGameweek(): Promise<number | null> {
    return this.queryGameweek(
      'SELECT MIN(event) AS "gameweek" FROM fixtures_read WHERE event IS NOT NULL AND finished IS NOT TRUE AND finished_provisional IS NOT TRUE',
    );
  }

  findLatestMetricsGameweek(): Promise<number | null> {
    return this.queryGameweek('SELECT MAX(as_of_gameweek) AS "gameweek" FROM player_metrics');
  }

  findPlayersWithMetrics(gameweek: number): Promise<ReportPlayer[]> {
    return this.dataSource.query(PLAYERS_WITH_METRICS_SQL, [gameweek]);
  }

  async upsertReport(
    gameweek: number,
    payload: ReportPayload,
    manager?: EntityManager,
  ): Promise<StoredReport> {
    const executor = manager ?? this.dataSource;
    const [storedReport] = await executor.query(UPSERT_REPORT_SQL, [
      gameweek,
      JSON.stringify(payload),
    ]);
    return storedReport;
  }

  findByGameweek(gameweek: number): Promise<StoredReport | null> {
    return this.queryOne(
      `SELECT ${REPORT_COLUMNS} FROM gameweek_reports WHERE gameweek_number = $1`,
      [gameweek],
    );
  }

  findLatestStored(): Promise<StoredReport | null> {
    return this.queryOne(
      `SELECT ${REPORT_COLUMNS} FROM gameweek_reports ORDER BY gameweek_number DESC LIMIT 1`,
    );
  }

  private async queryGameweek(sql: string): Promise<number | null> {
    const row = await this.queryOne<{ gameweek: number | null }>(sql);
    return row?.gameweek ?? null;
  }

  private async queryOne<Row>(sql: string, parameters?: unknown[]): Promise<Row | null> {
    const [row] = await this.dataSource.query(sql, parameters);
    return row ?? null;
  }
}
