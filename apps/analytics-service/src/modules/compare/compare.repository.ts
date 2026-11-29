import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface CompareRow {
  id: number;
  web_name: string;
  team_short_name: string;
  position: string;
  now_cost: number;
  status: string;
  as_of_gameweek: number | null;
  form_3: number | null;
  form_5: number | null;
  avg_minutes_5: number | null;
  minutes_reliability: number | null;
  points_per_million: number | null;
  xgi_per90_5: number | null;
  ownership_trend: number | null;
  position_rank: number | null;
  score: number | null;
  difficulty_3: number | null;
  difficulty_5: number | null;
  has_double_3: boolean | null;
  has_blank_3: boolean | null;
}

@Injectable()
export class CompareRepository {
  constructor(private readonly ds: DataSource) {}

  /** Метрики берутся за последний рассчитанный тур, календарь за последний рассчитанный срез. */
  findRows(ids: number[]): Promise<CompareRow[]> {
    return this.ds.query(
      `SELECT p.id, p.web_name,
              t.short_name AS team_short_name,
              et.singular_name_short AS position,
              p.now_cost, p.status,
              m.as_of_gameweek,
              m.form_3::float8 AS form_3,
              m.form_5::float8 AS form_5,
              m.avg_minutes_5::float8 AS avg_minutes_5,
              m.minutes_reliability::float8 AS minutes_reliability,
              m.points_per_million::float8 AS points_per_million,
              m.xgi_per90_5::float8 AS xgi_per90_5,
              m.ownership_trend::float8 AS ownership_trend,
              m.position_rank,
              m.score::float8 AS score,
              d3.difficulty::float8 AS difficulty_3,
              d5.difficulty::float8 AS difficulty_5,
              d3.has_double AS has_double_3,
              d3.has_blank AS has_blank_3
         FROM players_read p
         JOIN teams_read t ON t.id = p.team
         JOIN element_types_read et ON et.id = p.element_type
         LEFT JOIN player_metrics m
                ON m.player_id = p.id
               AND m.as_of_gameweek = (SELECT MAX(as_of_gameweek) FROM player_metrics)
         LEFT JOIN team_fixture_difficulty d3
                ON d3.team_id = p.team AND d3.horizon = 3
               AND d3.as_of_gameweek = (
                     SELECT MAX(as_of_gameweek) FROM team_fixture_difficulty WHERE horizon = 3)
         LEFT JOIN team_fixture_difficulty d5
                ON d5.team_id = p.team AND d5.horizon = 5
               AND d5.as_of_gameweek = (
                     SELECT MAX(as_of_gameweek) FROM team_fixture_difficulty WHERE horizon = 5)
        WHERE p.id = ANY($1::int[])`,
      [ids],
    );
  }
}
