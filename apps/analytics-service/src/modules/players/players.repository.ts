import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PlayerSearchItemDto } from './dto/player-search-item.dto';
import {
  PlayerTopItemDto,
  Position,
  TopMetric,
  MIN_TOP_RELIABILITY,
  PlayerInjuryItemDto,
} from './top-metrics';

@Injectable()
export class PlayersRepository {
  constructor(private readonly dataSource: DataSource) {}

  search(term: string, limit: number): Promise<PlayerSearchItemDto[]> {
    return this.dataSource.query(
      String.raw`
        WITH q AS (
          SELECT s.t AS term,
                 replace(replace(replace(s.t, '\', '\\'), '%', '\%'), '_', '\_') AS like_term
          FROM (SELECT f_unaccent(lower($1)) AS t) s
        )
        SELECT p.id, p.web_name, p.first_name, p.second_name,
               p.team AS team_id, t.short_name AS team_short_name,
               et.singular_name_short AS position,
               p.now_cost, p.status
        FROM players_read p
        CROSS JOIN q
        JOIN teams_read t ON t.id = p.team
        JOIN element_types_read et ON et.id = p.element_type
        WHERE p.search_name % q.term
           OR q.term <% p.search_name
           OR p.search_name LIKE '%' || q.like_term || '%'
        ORDER BY GREATEST(similarity(p.search_name, q.term),
                          word_similarity(q.term, p.search_name)) DESC,
                 p.total_points DESC
        LIMIT $2
      `,
      [term, limit],
    );
  }

  async latestGameweek(): Promise<number | null> {
    const rows = await this.dataSource.query(
      'SELECT MAX(as_of_gameweek) AS gw FROM player_metrics',
    );
    return rows[0]?.gw ?? null;
  }

  top(
    metric: TopMetric,
    position: Position | undefined,
    limit: number,
    gameweek: number,
  ): Promise<PlayerTopItemDto[]> {
    return this.dataSource.query(
      `SELECT p.id, p.web_name,
            p.team AS team_id, t.short_name AS team_short_name,
            et.singular_name_short AS position,
            p.now_cost, p.status,
            p.chance_of_playing_next_round AS chance_next_round,
            m.as_of_gameweek,
            m.${metric}::float8 AS value,
            m.score::float8 AS score,
            m.form_5::float8 AS form_5,
            m.xgi_per90_5::float8 AS xgi_per90_5,
            m.minutes_reliability::float8 AS minutes_reliability,
            m.position_rank
       FROM player_metrics m
       JOIN players_read p ON p.id = m.player_id
       JOIN teams_read t ON t.id = p.team
       JOIN element_types_read et ON et.id = p.element_type
      WHERE m.as_of_gameweek = $1
        AND ($2::text IS NULL OR et.singular_name_short = $2)
        AND p.status <> 'u'
        AND m.${metric} IS NOT NULL
        AND COALESCE(m.minutes_reliability, 0) >= $4
      ORDER BY m.${metric} DESC, p.id
      LIMIT $3`,
      [gameweek, position ?? null, limit, MIN_TOP_RELIABILITY],
    );
  }

  findByIds(ids: number[]): Promise<PlayerSearchItemDto[]> {
    return this.dataSource.query(
      `SELECT p.id, p.web_name, p.first_name, p.second_name,
              p.team AS team_id, t.short_name AS team_short_name,
              et.singular_name_short AS position,
              p.now_cost, p.status
         FROM players_read p
         JOIN teams_read t ON t.id = p.team
         JOIN element_types_read et ON et.id = p.element_type
        WHERE p.id = ANY($1::int[])
        ORDER BY array_position($1::int[], p.id)`,
      [ids],
    );
  }

  findInjuryNews(ids: number[], minOwnership: number): Promise<PlayerInjuryItemDto[]> {
    return this.dataSource.query(
      `SELECT p.id, p.web_name, t.short_name AS team_short_name,
              p.status,
              p.chance_of_playing_next_round AS chance_next_round,
              p.news,
              p.selected_by_percent::float8 AS ownership_pct,
              (p.id = ANY($1::int[])) AS watched
         FROM players_read p
         JOIN teams_read t ON t.id = p.team
        WHERE p.status <> 'a'
          AND (
            p.id = ANY($1::int[])
            OR (p.status <> 'u' AND p.selected_by_percent::float8 >= $2)
          )
        ORDER BY ownership_pct DESC, p.id`,
      [ids, minOwnership],
    );
  }
}
