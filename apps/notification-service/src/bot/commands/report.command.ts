import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Bot, Context } from 'grammy';
import { BotCommand } from './bot-command.interface';
import {
  AnalyticsApiClient,
  AnalyticsRequestError,
  AnalyticsUnavailableError,
} from '../../clients/analytics-api/analytics-api.client';
import { formatReport } from '../formatters/report.formatter';
import { FAILED_TEXT, UNAVAILABLE_TEXT } from './messages';
import { HTTP_STATUS_NOT_FOUND, REPORT_NOT_READY_TEXT } from './commands.constatnts';

@Injectable()
export class ReportCommand implements BotCommand {
  readonly name = 'report';
  readonly description = 'Analysis of the upcoming gameweek';
  readonly inMenu = true;

  private readonly logger = new Logger(ReportCommand.name);

  constructor(private readonly analyticsApiClient: AnalyticsApiClient) {}

  register(bot: Bot): void {
    bot.command(this.name, (ctx) => this.handleCommand(ctx));
  }

  private async handleCommand(ctx: Context): Promise<void> {
    try {
      const gameweekReport = await this.analyticsApiClient.latestReport();
      await ctx.reply(formatReport(gameweekReport), { parse_mode: 'HTML' });
    } catch (error) {
      this.logger.error(`/report failed: ${(error as Error).message}`);
      await ctx.reply(this.getFailureText(error));
    }
  }

  private getFailureText(error: unknown): string {
    if (error instanceof AnalyticsRequestError && error.status === HTTP_STATUS_NOT_FOUND) {
      return REPORT_NOT_READY_TEXT;
    }
    if (error instanceof AnalyticsUnavailableError) {
      return UNAVAILABLE_TEXT;
    }
    return FAILED_TEXT;
  }
}
