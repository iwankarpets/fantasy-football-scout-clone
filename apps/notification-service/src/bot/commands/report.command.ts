import { Injectable, Logger } from '@nestjs/common';
import { Bot } from 'grammy';
import { BotCommand } from './bot-command.interface';
import {
  AnalyticsApiClient,
  AnalyticsRequestError,
  AnalyticsUnavailableError,
} from '../../clients/analytics-api/analytics-api.client';
import { formatReport } from '../formatters/report.formatter';
import { FAILED_TEXT, UNAVAILABLE_TEXT } from './messages';

const NOT_READY_TEXT = 'Разбор тура пока не готов, попробуйте позже.';

@Injectable()
export class ReportCommand implements BotCommand {
  readonly name = 'report';
  readonly description = 'Разбор ближайшего тура';
  readonly inMenu = true;

  private readonly logger = new Logger(ReportCommand.name);

  constructor(private readonly analytics: AnalyticsApiClient) {}

  register(bot: Bot) {
    bot.command(this.name, async (ctx) => {
      try {
        const report = await this.analytics.latestReport();
        await ctx.reply(formatReport(report), { parse_mode: 'HTML' });
      } catch (e) {
        this.logger.error(`/report failed: ${(e as Error).message}`);
        if (e instanceof AnalyticsRequestError && e.status === 404) {
          await ctx.reply(NOT_READY_TEXT);
        } else {
          await ctx.reply(e instanceof AnalyticsUnavailableError ? UNAVAILABLE_TEXT : FAILED_TEXT);
        }
      }
    });
  }
}
