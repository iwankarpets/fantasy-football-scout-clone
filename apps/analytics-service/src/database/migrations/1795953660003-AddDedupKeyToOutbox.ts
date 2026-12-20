import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDedupKeyToOutbox1795953660003 implements MigrationInterface {
  name = 'AddDedupKeyToOutbox1795953660003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE outbox_events
        ADD COLUMN IF NOT EXISTS dedup_key character varying
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_outbox_dedup_key
        ON outbox_events (dedup_key)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS uq_outbox_dedup_key`);
    await queryRunner.query(`ALTER TABLE outbox_events DROP COLUMN IF EXISTS dedup_key`);
  }
}
