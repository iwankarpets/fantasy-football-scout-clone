import { Injectable } from '@nestjs/common';
import { AnalyticsApiClient } from '../../clients/analytics-api/analytics-api.client';
import { formatReport } from '../../bot/formatters/report.formatter';

const CACHE_TTL_MS = 60_000;
const PARSE_MODE = 'HTML';

@Injectable()
export class ReportMessageBuilder {
  private readonly cache = new Map<number, { text: string; at: number }>();

  constructor(private readonly analytics: AnalyticsApiClient) {}

  async build(gameweek: number): Promise<{ text: string; parseMode: 'HTML' }> {
    const cached = this.cache.get(gameweek);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      return { text: cached.text, parseMode: PARSE_MODE };
    }
    const text = formatReport(await this.analytics.reportByGameweek(gameweek));
    this.cache.set(gameweek, { text, at: Date.now() });
    return { text, parseMode: PARSE_MODE };
  }
}
