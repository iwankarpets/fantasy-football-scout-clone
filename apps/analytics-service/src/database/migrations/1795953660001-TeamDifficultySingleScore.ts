import { MigrationInterface, QueryRunner } from 'typeorm';

export class TeamDifficultySingleScore1795953660001 implements MigrationInterface {
  name = 'TeamDifficultySingleScore1795953660001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE team_fixture_difficulty ADD COLUMN IF NOT EXISTS difficulty numeric(4,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE team_fixture_difficulty DROP COLUMN IF EXISTS attack_difficulty`,
    );
    await queryRunner.query(
      `ALTER TABLE team_fixture_difficulty DROP COLUMN IF EXISTS defence_difficulty`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_team_fixture_difficulty
         ON team_fixture_difficulty (team_id, as_of_gameweek, horizon)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS uq_team_fixture_difficulty`);
    await queryRunner.query(
      `ALTER TABLE team_fixture_difficulty ADD COLUMN IF NOT EXISTS attack_difficulty numeric(4,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE team_fixture_difficulty ADD COLUMN IF NOT EXISTS defence_difficulty numeric(4,2)`,
    );
    await queryRunner.query(`ALTER TABLE team_fixture_difficulty DROP COLUMN IF EXISTS difficulty`);
  }
}
