import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RabbitService } from '@app/messaging';

const POLL_INTERVAL_MS = 1000;
const MAX_PER_TICK = 50;

type OutboxEnvelope = Parameters<RabbitService['publish']>[0];

/**
 * Фоновая задача: раз в секунду берёт неотправленные строки outbox_events и отправляет их в RabbitMQ.
 * Строка блокируется (SKIP LOCKED) на время отправки, поэтому несколько копий сервиса
 * не хватают одну и ту же. Если сервис упал между отправкой и пометкой, событие уйдёт повторно:
 * получатель отсекает дубли по event_id.
 */
@Injectable()
export class OutboxPublisher implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(OutboxPublisher.name);
  private timer?: NodeJS.Timeout;
  private busy = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly rabbitService: RabbitService,
  ) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.tick(), POLL_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    try {
      for (let i = 0; i < MAX_PER_TICK; i++) {
        if (!(await this.publishNext())) {
          break;
        }
      }
    } catch (e) {
      // брокер недоступен: строка остаётся неотправленной, повторим на следующем тике
      this.logger.warn(`outbox publish failed: ${(e as Error).message}`);
    } finally {
      this.busy = false;
    }
  }

  /** Одна строка за транзакцию: отправили и сразу пометили. false, если отправлять нечего. */
  private publishNext(): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const rows: { id: string; payload: OutboxEnvelope }[] = await manager.query(
        `SELECT id, payload
           FROM outbox_events
          WHERE published_at IS NULL
          ORDER BY created_at, id
          LIMIT 1
          FOR UPDATE SKIP LOCKED`,
      );
      if (rows.length === 0) {
        return false;
      }

      await this.rabbitService.publish(rows[0].payload);
      await m.query('UPDATE outbox_events SET published_at = now() WHERE id = $1', [rows[0].id]);
      return true;
    });
  }
}
