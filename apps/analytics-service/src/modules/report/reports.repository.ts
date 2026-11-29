import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ReportPayload, ReportPlayer, StoredReport } from './reports.types';

const FIELDS = 'id, gameweek_number, generated_at, status, payload';

@Injectable()
export class ReportsRepository {
  constructor(private readonly ds: DataSource) {}

  /** Тур, к дедлайну которого готовится разбор: первый незавершённый. null в конце сезона. */
  async targetGameweek(): Promise<number | null> {
    const [row] = await this.ds.query(
      'SELECT MIN(id) AS gw FROM gameweeks_read WHERE finished IS NOT TRUE',
    );
    return row?.gw ?? null;
  }

  async metricsGameweek(): Promise<number | null> {
    const [row] = await this.ds.query('SELECT MAX(as_of_gameweek) AS gw FROM player_metrics');
    return row?.gw ?? null;
  }

  /**
   * Все игроки с метриками последнего расчёта и матчами команды в целевом туре.
   * TODO: проверь, что в players_read есть колонка selected_by_percent.
   */
  loadPlayers(gameweek: number): Promise<ReportPlayer[]> {
    return this.ds.query(
      `WITH upcoming AS (
         SELECT team_h AS team_id, team_h_difficulty AS difficulty FROM fixtures_read
          WHERE event = $1 AND finished IS NOT TRUE AND finished_provisional IS NOT TRUE
         UNION ALL
         SELECT team_a, team_a_difficulty FROM fixtures_read
          WHERE event = $1 AND finished IS NOT TRUE AND finished_provisional IS NOT TRUE
       ),
       next AS (
         SELECT team_id, COUNT(*)::int AS matches, AVG(difficulty)::float8 AS difficulty
           FROM upcoming GROUP BY team_id
       )
       SELECT p.id, p.web_name,
              t.short_name AS team_short_name,
              et.singular_name_short AS position,
              p.now_cost, p.status,
              m.score::float8 AS score,
              m.form_5::float8 AS form_5,
              p.selected_by_percent::float8 AS ownership_pct,
              n.difficulty AS next_difficulty,
              COALESCE(n.matches, 0) AS next_matches
         FROM players_read p
         JOIN teams_read t ON t.id = p.team
         JOIN element_types_read et ON et.id = p.element_type
         LEFT JOIN player_metrics m
                ON m.player_id = p.id
               AND m.as_of_gameweek = (SELECT MAX(as_of_gameweek) FROM player_metrics)
         LEFT JOIN next n ON n.team_id = p.team`,
      [gameweek],
    );
  }

  async upsert(
    gameweek: number,
    payload: ReportPayload,
    manager?: EntityManager,
  ): Promise<StoredReport> {
    const [row] = await (manager ?? this.ds).query(
      `INSERT INTO gameweek_reports (gameweek_number, status, payload)
       VALUES ($1, 'ready', $2::jsonb)
       ON CONFLICT (gameweek_number) DO UPDATE
         SET status = 'ready', payload = EXCLUDED.payload, generated_at = now()
       RETURNING ${FIELDS}`,
      [gameweek, JSON.stringify(payload)],
    );
    return row;
  }

  async findByGameweek(gameweek: number): Promise<StoredReport | null> {
    const [row] = await this.ds.query(
      `SELECT ${FIELDS} FROM gameweek_reports WHERE gameweek_number = $1`,
      [gameweek],
    );
    return row ?? null;
  }

  async findLatestStored(): Promise<StoredReport | null> {
    const [row] = await this.ds.query(
      `SELECT ${FIELDS} FROM gameweek_reports ORDER BY gameweek_number DESC LIMIT 1`,
    );
    return row ?? null;
  }
}
