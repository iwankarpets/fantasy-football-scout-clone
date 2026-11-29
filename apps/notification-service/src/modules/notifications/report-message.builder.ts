import { Injectable } from '@nestjs/common';
import { AnalyticsApiClient } from '../../clients/analytics-api/analytics-api.client';
import { formatReport } from '../../bot/formatters/report.formatter';

const CACHE_TTL_MS = 60_000;

/**
 * Текст уведомления типа 'report': разбор запрашивается у Analytics в момент отправки.
 * Рассылка идёт по одному сообщению на пользователя, поэтому готовый текст
 * на минуту кэшируется, чтобы не дёргать Analytics на каждого получателя.
 */
@Injectable()
export class ReportMessageBuilder {
  private cache?: { text: string; at: number };

  constructor(private readonly analytics: AnalyticsApiClient) {}

  /** Сообщение нужно отправлять с parse_mode: 'HTML'. */
  async build(): Promise<{ text: string; parseMode: 'HTML' }> {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL_MS) {
      return { text: this.cache.text, parseMode: 'HTML' };
    }
    const text = formatReport(await this.analytics.latestReport());
    this.cache = { text, at: Date.now() };
    return { text, parseMode: 'HTML' };
  }
}
