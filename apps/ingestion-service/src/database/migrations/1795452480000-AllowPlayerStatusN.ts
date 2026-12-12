import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowPlayerStatusN1795452480000 implements MigrationInterface {
  name = 'AllowPlayerStatusN1795452480000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE players DROP CONSTRAINT players_status_chk`);
    await q.query(`
      ALTER TABLE players
        ADD CONSTRAINT players_status_chk
        CHECK (status IN ('a', 'd', 'i', 's', 'u', 'n'))
    `);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE players DROP CONSTRAINT players_status_chk`);
    await q.query(`
      ALTER TABLE players
        ADD CONSTRAINT players_status_chk
        CHECK (status IN ('a', 'd', 'i', 's', 'u'))
    `);
  }
}
