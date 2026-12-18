import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  FixtureLite,
  GameweekLite,
  TeamDifficultyCalculationInput,
  TeamDifficultyItemDto,
  TeamDifficultyRow,
} from './team-difficulty.interfaces';

@Injectable()
export class TeamDifficultyRepository {
  constructor(private readonly dataSource: DataSource) {}

  async loadCalculationInput(): Promise<TeamDifficultyCalculationInput> {
    const [teamRows, gameweeks, fixtures] = await Promise.all([
      this.dataSource.query('SELECT id, short_name FROM teams_read ORDER BY id'),
      this.dataSource.query('SELECT id, finished FROM gameweeks_read ORDER BY id'),
      this.dataSource.query(
        `SELECT event, team_h, team_a, team_h_difficulty, team_a_difficulty,
                finished, finished_provisional
           FROM fixtures_read
          WHERE event IS NOT NULL`,
      ),
    ]);
    return {
      teamIds: teamRows.map((teamRow: { id: number }) => teamRow.id),
      teamShortNames: new Map<number, string>(
        teamRows.map((team: { id: number; short_name: string }) => [team.id, team.short_name]),
      ),
      gameweeks,
      fixtures,
    };
  }

  async upsertMany(difficultyRows: TeamDifficultyRow[]): Promise<number> {
    if (difficultyRows.length === 0) {
      return 0;
    }

    const upsertedRows: unknown[] = await this.dataSource.query(
      `INSERT INTO team_fixture_difficulty
         (team_id, as_of_gameweek, horizon, difficulty, matches_count,
          has_double, has_blank, opponents)
       SELECT team_id, as_of_gameweek, horizon, difficulty, matches_count,
              has_double, has_blank, opponents::jsonb
         FROM unnest(
           $1::int[], $2::int[], $3::int[], $4::numeric[], $5::int[],
           $6::bool[], $7::bool[], $8::text[]
         ) AS t(team_id, as_of_gameweek, horizon, difficulty, matches_count,
                has_double, has_blank, opponents)
       ON CONFLICT (team_id, as_of_gameweek, horizon) DO UPDATE SET
         difficulty    = EXCLUDED.difficulty,
         matches_count = EXCLUDED.matches_count,
         has_double    = EXCLUDED.has_double,
         has_blank     = EXCLUDED.has_blank,
         opponents     = EXCLUDED.opponents
       RETURNING team_id`,
      [
        difficultyRows.map((row) => row.team_id),
        difficultyRows.map((row) => row.as_of_gameweek),
        difficultyRows.map((row) => row.horizon),
        difficultyRows.map((row) => row.difficulty),
        difficultyRows.map((row) => row.matches_count),
        difficultyRows.map((row) => row.has_double),
        difficultyRows.map((row) => row.has_blank),
        difficultyRows.map((row) => JSON.stringify(row.opponents)),
      ],
    );

    return upsertedRows.length;
  }

  findLatestByHorizon(horizon: number): Promise<TeamDifficultyItemDto[]> {
    return this.dataSource.query(
      `SELECT d.team_id, t.short_name AS team_short_name,
              d.as_of_gameweek, d.horizon,
              d.difficulty::float8 AS difficulty,
              d.matches_count, d.has_double, d.has_blank,
              d.opponents
         FROM team_fixture_difficulty d
         JOIN teams_read t ON t.id = d.team_id
        WHERE d.horizon = $1
          AND d.as_of_gameweek = (
                SELECT MAX(as_of_gameweek) FROM team_fixture_difficulty WHERE horizon = $1)
        ORDER BY d.difficulty NULLS LAST, t.short_name`,
      [horizon],
    );
  }
}
