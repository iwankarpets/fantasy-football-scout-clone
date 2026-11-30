import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddElementTypesSyncedAt1794700000004 implements MigrationInterface {
  name = 'AddElementTypesSyncedAt1794700000004';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE element_types_read ADD COLUMN IF NOT EXISTS synced_at timestamptz NOT NULL DEFAULT now()`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE element_types_read DROP COLUMN IF EXISTS synced_at`);
  }
}
