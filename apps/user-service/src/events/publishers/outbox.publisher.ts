import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RabbitService } from '@app/messaging';

const POLL_INTERVAL_MS = 1000;
const BATCH_SIZE = 100;

@Injectable()
export class OutboxPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxPublisher.name);
  private timer?: NodeJS.Timeout;
  private stopped = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly rabbitService: RabbitService,
  ) {}

  onModuleInit(): void {
    this.schedule(POLL_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    this.stopped = true;
    if (this.timer) {
      clearTimeout(this.timer);
    }
  }

  private schedule(delay: number): void {
    if (this.stopped) {
      return;
    }
    this.timer = setTimeout(() => {
      void this.run();
    }, delay);
  }

  private async run(): Promise<void> {
    let next = POLL_INTERVAL_MS;
    try {
      const sent = await this.tick();
      if (sent === BATCH_SIZE) {
        next = 0;
      }
    } catch (e) {
      this.logger.error(`Error publishing outbox events: ${(e as Error).message}`);
    }
    this.schedule(next);
  }

  private async tick(): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const rows: {
        id: string;
        payload: { type: string; event_id: string; occurred_at: string };
      }[] = await manager.query(
        `SELECT id, payload
             FROM outbox_events
            WHERE published_at IS NULL
            ORDER BY created_at, id
            LIMIT $1
            FOR UPDATE SKIP LOCKED`,
        [BATCH_SIZE],
      );
      if (rows.length === 0) {
        return 0;
      }

      const sentIds: string[] = [];
      for (const row of rows) {
        try {
          await this.rabbitService.publish(row.payload);
          sentIds.push(row.id);
        } catch (error) {
          this.logger.warn(`Failed to send ${row.id}: ${(error as Error).message}`);
          break;
        }
      }

      if (sentIds.length > 0) {
        await manager.query(
          `UPDATE outbox_events SET published_at = now() WHERE id = ANY($1::uuid[])`,
          [sentIds],
        );
      }
      return sentIds.length;
    });
  }
}
