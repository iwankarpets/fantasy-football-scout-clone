import { Injectable } from '@nestjs/common';
import { AnalyticsApiClient } from '../../clients/analytics-api/analytics-api.client';
import { formatReport } from '../../bot/formatters/report.formatter';

const CACHE_TTL_MS = 60_000;
const PARSE_MODE = 'HTML';

@Injectable()
export class ReportMessageBuilder {
  private cache?: { text: string; at: number };

  constructor(private readonly analytics: AnalyticsApiClient) {}

  async build(): Promise<{ text: string; parseMode: 'HTML' }> {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL_MS) {
      return { text: this.cache.text, parseMode: PARSE_MODE };
    }
    const text = formatReport(await this.analytics.latestReport());
    this.cache = { text, at: Date.now() };
    return { text, parseMode: PARSE_MODE };
  }
}
