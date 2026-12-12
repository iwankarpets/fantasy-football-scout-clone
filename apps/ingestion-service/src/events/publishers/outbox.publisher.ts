import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { RabbitService } from '@app/messaging';

interface OutboxPayload {
  type: string;
  event_id: string;
  occurred_at: string;
}

interface OutboxRow {
  id: string;
  payload: OutboxPayload;
}

const POLL_INTERVAL_MS = 1000;
const NO_DELAY_MS = 0;
const BATCH_SIZE = 100;

const LOCK_UNPUBLISHED_ROWS_SQL = `
  SELECT id, payload
    FROM outbox_events
   WHERE published_at IS NULL
   ORDER BY created_at, id
   LIMIT $1
     FOR UPDATE SKIP LOCKED`;

const MARK_PUBLISHED_SQL = `
  UPDATE outbox_events
     SET published_at = now()
   WHERE id = ANY($1::uuid[])`;

const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

@Injectable()
export class OutboxPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxPublisher.name);
  private pollTimer?: NodeJS.Timeout;
  private isStopped = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly rabbitService: RabbitService,
  ) {}

  onModuleInit(): void {
    this.scheduleNextPoll(POLL_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    this.isStopped = true;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
    }
  }

  private scheduleNextPoll(delayMs: number): void {
    if (this.isStopped) {
      return;
    }
    this.pollTimer = setTimeout(() => {
      void this.poll();
    }, delayMs);
  }

  private async poll(): Promise<void> {
    let nextDelayMs = POLL_INTERVAL_MS;

    try {
      const publishedCount = await this.publishPendingBatch();
      if (publishedCount === BATCH_SIZE) {
        nextDelayMs = NO_DELAY_MS;
      }
    } catch (error) {
      this.logger.error(`Error publishing outbox events: ${errorMessageOf(error)}`);
    }

    this.scheduleNextPoll(nextDelayMs);
  }

  private publishPendingBatch(): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const rows = await this.lockUnpublishedRows(manager);
      if (rows.length === 0) {
        return 0;
      }

      const publishedIds = await this.publishInOrderUntilFirstFailure(rows);
      if (publishedIds.length > 0) {
        await manager.query(MARK_PUBLISHED_SQL, [publishedIds]);
      }
      return publishedIds.length;
    });
  }

  private lockUnpublishedRows(manager: EntityManager): Promise<OutboxRow[]> {
    return manager.query(LOCK_UNPUBLISHED_ROWS_SQL, [BATCH_SIZE]);
  }

  private async publishInOrderUntilFirstFailure(rows: readonly OutboxRow[]): Promise<string[]> {
    const publishedIds: string[] = [];

    for (const row of rows) {
      try {
        await this.rabbitService.publish(row.payload);
        publishedIds.push(row.id);
      } catch (error) {
        this.logger.warn(`Failed to send ${row.id}: ${errorMessageOf(error)}`);
        break;
      }
    }

    return publishedIds;
  }
}
