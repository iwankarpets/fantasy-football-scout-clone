import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { GrammyError } from 'grammy';
import { DataSource, EntityManager } from 'typeorm';
import { formatNotification, toNotificationEvent } from './message-formatter';
import { TelegramSender } from './telegram-sender';
import { ReportMessageBuilder } from './report-message.builder';
import { AnalyticsApiClient } from '../../clients/analytics-api/analytics-api.client';

const POLL_INTERVAL_MS = 2000;
const BATCH_SIZE = 20;
const MAX_SEND_ATTEMPTS = 5;
const PAUSE_BETWEEN_SENDS_MS = 50;
const TELEGRAM_FORBIDDEN_ERROR_CODE = 403;

const REPORT_NOTIFICATION_TYPE = 'report';
const BOT_BLOCKED_ERROR_TEXT = 'bot blocked';
const FALLBACK_NOTIFICATION_TEXT = 'New notification';

interface QueuedNotificationRow {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  attempts: number;
  user_id: string;
  telegram_chat_id: number;
  timezone: string;
}

interface OutgoingMessage {
  text: string;
  parseMode?: 'HTML';
}

const sleep = (durationMs: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, durationMs));

@Injectable()
export class DeliveryService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(DeliveryService.name);
  private pollTimer?: NodeJS.Timeout;
  private isStopped = false;
  private readonly playerNames = new Map<number, string>();

  constructor(
    private readonly dataSource: DataSource,
    private readonly telegramSender: TelegramSender,
    private readonly reportMessageBuilder: ReportMessageBuilder,
    private readonly analyticsApi: AnalyticsApiClient,
  ) {}

  onApplicationBootstrap(): void {
    this.scheduleNextCycle(POLL_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    this.isStopped = true;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
    }
  }

  private scheduleNextCycle(delayMs: number): void {
    if (this.isStopped) {
      return;
    }
    this.pollTimer = setTimeout(() => void this.runCycle(), delayMs);
  }

  private async runCycle(): Promise<void> {
    let nextDelayMs = POLL_INTERVAL_MS;
    try {
      const processedCount = await this.deliverQueuedBatch();
      if (processedCount === BATCH_SIZE) {
        nextDelayMs = 0; // queue is not empty, fetch the next batch immediately
      }
    } catch (error) {
      this.logger.error(`Delivery cycle failed: ${(error as Error).message}`);
    }
    this.scheduleNextCycle(nextDelayMs);
  }

  private async deliverQueuedBatch(): Promise<number> {
    return this.dataSource.transaction(async (entityManager) => {
      const queuedRows: QueuedNotificationRow[] = await entityManager.query(
        `SELECT n.id, n.type, n.payload, n.attempts, n.user_id, r.telegram_chat_id, r.timezone
           FROM notifications n
           JOIN recipients r ON r.user_id = n.user_id
          WHERE n.status = 'queued' AND n.scheduled_at <= now() AND r.is_active = true
          ORDER BY n.scheduled_at
          LIMIT $1
          FOR UPDATE OF n SKIP LOCKED`,
        [BATCH_SIZE],
      );

      for (const queuedRow of queuedRows) {
        try {
          const { text, parseMode } = await this.buildMessage(queuedRow);
          await this.telegramSender.send(
            Number(queuedRow.telegram_chat_id),
            text,
            parseMode ? { parseMode } : undefined,
          );
          await entityManager.query(
            `UPDATE notifications SET status = 'sent', sent_at = now(), attempts = attempts + 1 WHERE id = $1`,
            [queuedRow.id],
          );
        } catch (error) {
          await this.handleDeliveryError(queuedRow, error as Error, entityManager);
        }
        await sleep(PAUSE_BETWEEN_SENDS_MS);
      }
      return queuedRows.length;
    });
  }

  private async buildMessage(queuedRow: QueuedNotificationRow): Promise<OutgoingMessage> {
    if (queuedRow.type === REPORT_NOTIFICATION_TYPE) {
      const gameweek = Number(queuedRow.payload.gameweek_number);
      if (!Number.isInteger(gameweek)) {
        throw new Error(`Report notification ${queuedRow.id} has no gameweek_number`);
      }
      return this.reportMessageBuilder.build(gameweek);
    }

    const notificationEvent = toNotificationEvent(queuedRow.type, queuedRow.payload);
    if (!notificationEvent) {
      this.logger.warn(`Unknown notification type "${queuedRow.type}" (id ${queuedRow.id})`);
      return { text: FALLBACK_NOTIFICATION_TEXT };
    }

    const text = formatNotification(notificationEvent, queuedRow.timezone);
    const playerId = Number(queuedRow.payload.player_id);
    return {
      text: Number.isInteger(playerId) ? await this.withPlayerName(text, playerId) : text,
    };
  }

  private async handleDeliveryError(
    queuedRow: QueuedNotificationRow,
    error: Error,
    entityManager: EntityManager,
  ): Promise<void> {
    if (error instanceof GrammyError && error.error_code === TELEGRAM_FORBIDDEN_ERROR_CODE) {
      this.logger.warn(`User ${queuedRow.user_id} blocked the bot, deactivating`);
      await entityManager.query(
        `UPDATE recipients SET is_active = false, updated_at = now() WHERE user_id = $1`,
        [queuedRow.user_id],
      );
      await entityManager.query(
        `UPDATE notifications SET status = 'failed', error = $2, attempts = attempts + 1 WHERE id = $1`,
        [queuedRow.id, BOT_BLOCKED_ERROR_TEXT],
      );
      return;
    }

    const attemptsMade = queuedRow.attempts + 1;
    this.logger.warn(`Send ${queuedRow.id} failed (attempt ${attemptsMade}): ${error.message}`);

    if (attemptsMade >= MAX_SEND_ATTEMPTS) {
      await entityManager.query(
        `UPDATE notifications SET status = 'failed', attempts = $2, error = $3 WHERE id = $1`,
        [queuedRow.id, attemptsMade, error.message],
      );
    } else {
      await entityManager.query(
        `UPDATE notifications SET attempts = $2, error = $3,
                scheduled_at = now() + make_interval(mins => $2) WHERE id = $1`,
        [queuedRow.id, attemptsMade, error.message],
      );
    }
  }

  private async withPlayerName(text: string, playerId: number): Promise<string> {
    let name = this.playerNames.get(playerId);
    if (!name) {
      try {
        const [player] = await this.analyticsApi.playersByIds([playerId]);
        name = player?.web_name;
        if (name) {
          this.playerNames.set(playerId, name);
        }
      } catch (error) {
        this.logger.warn(`Player name unavailable: ${(error as Error).message}`);
      }
    }
    return name ? text.replace(`Player #${playerId}`, name) : text;
  }
}
