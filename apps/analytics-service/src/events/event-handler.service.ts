import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ParsedEvent } from '@app/messaging';
// TODO: поправь путь, если файл называется иначе
import { SnapshotReadyHandler } from '../modules/sync/snapshot-ready.handler';
import { ProcessedEventsRepository } from './processed-events.repository';
import { ReportsService } from '../modules/report/reports.service';
import { GAMEWEEK_DEADLINE_APPROACHING, SNAPSHOT_READY } from '@app/contracts';

/**
 * Дедлайн-события приходят дважды за тур (за 24 и за 3 часа). Разбор нужен один раз,
 * поэтому реагируем только на раннее напоминание.
 */
export const REPORT_MIN_HOURS_LEFT = 12;

/**
 * Одна транзакция на событие: отметка в processed_events + действие.
 * Если действие бросит ошибку, откатится и отметка; RabbitService повторит
 * обработку (3 попытки), затем отправит сообщение в DLQ.
 */
@Injectable()
export class EventHandler {
  private readonly logger = new Logger(EventHandler.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly processed: ProcessedEventsRepository,
    private readonly snapshotReady: SnapshotReadyHandler,
    private readonly reports: ReportsService,
  ) {}

  async handle(event: ParsedEvent): Promise<void> {
    if (event.type === SNAPSHOT_READY) {
      const data = event.data;
      return this.inTransaction(event, () => this.snapshotReady.apply(data));
    }

    if (event.type === GAMEWEEK_DEADLINE_APPROACHING) {
      const data = event.data;
      if (data.hours_left < REPORT_MIN_HOURS_LEFT) {
        this.logger.debug(`Deadline in ${data.hours_left}h: report is made earlier, ignored`);
        return;
      }
      const correlationId = event.correlation_id; // TODO: проверь имя поля в конверте
      return this.inTransaction(event, async (m) => {
        await this.reports.generateAndAnnounce(m, correlationId);
      });
    }

    // player.* и gameweek.finished пока без реакции: подтверждаем, не засоряя processed_events
    this.logger.debug(`No handler for ${event.type}, ignored`);
  }

  private async inTransaction(
    event: ParsedEvent,
    work: (m: EntityManager) => Promise<void>,
  ): Promise<void> {
    await this.dataSource.transaction(async (m) => {
      const isNew = await this.processed.markProcessed(event.event_id, m);
      if (!isNew) {
        this.logger.warn(`Duplicate ${event.type} ${event.event_id}, skipped`);
        return;
      }
      await work(m);
    });
  }
}
