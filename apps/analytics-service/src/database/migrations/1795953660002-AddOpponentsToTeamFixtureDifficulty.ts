import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOpponentsToTeamFixtureDifficulty1795953660002 implements MigrationInterface {
  name = 'AddOpponentsToTeamFixtureDifficulty1795953660002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE team_fixture_difficulty
        ADD COLUMN IF NOT EXISTS opponents jsonb NOT NULL DEFAULT '[]'::jsonb
    `);

    await queryRunner.query(`
      ALTER TABLE team_fixture_difficulty
        ADD CONSTRAINT chk_team_fixture_difficulty_opponents_is_array
        CHECK (jsonb_typeof(opponents) = 'array')
    `);

    await queryRunner.query(`
      ALTER TABLE team_fixture_difficulty
        ALTER COLUMN difficulty DROP NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE team_fixture_difficulty
         SET difficulty = 0
       WHERE difficulty IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE team_fixture_difficulty
        ALTER COLUMN difficulty SET NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE team_fixture_difficulty
        DROP CONSTRAINT IF EXISTS chk_team_fixture_difficulty_opponents_is_array
    `);
    await queryRunner.query(`
      ALTER TABLE team_fixture_difficulty
        DROP COLUMN IF EXISTS opponents
    `);
  }
}
