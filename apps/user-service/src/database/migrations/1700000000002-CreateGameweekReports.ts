import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateGameweekReports1700000000002 implements MigrationInterface {
  name = 'CreateGameweekReports1700000000002';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE IF NOT EXISTS gameweek_reports (
        id              serial PRIMARY KEY,
        gameweek_number integer NOT NULL,
        generated_at    timestamptz NOT NULL DEFAULT now(),
        status          varchar(16) NOT NULL DEFAULT 'ready',
        payload         jsonb NOT NULL
      )
    `);
    // один отчёт на тур: повторная генерация перезаписывает
    await q.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_gameweek_reports_gameweek
        ON gameweek_reports (gameweek_number)
    `);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE IF EXISTS gameweek_reports');
  }
}
