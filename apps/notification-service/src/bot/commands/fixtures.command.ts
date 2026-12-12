import { Injectable, Logger } from '@nestjs/common';
import { Bot, Context } from 'grammy';
import { BotCommand } from './bot-command.interface';
import {
  AnalyticsApiClient,
  AnalyticsUnavailableError,
} from '../../clients/analytics-api/analytics-api.client';
import { formatFixtures } from '../formatters/fixtures.formatter';
import { FAILED_TEXT, UNAVAILABLE_TEXT } from './messages';
import { DEFAULT_HORIZON, FIXTURES_USAGE, SUPPORTED_HORIZONS } from './commands.constatnts';

function parseHorizon(rawArgument: string): number | null {
  if (rawArgument === '') {
    return DEFAULT_HORIZON;
  }
  const horizon = Number(rawArgument);
  return (SUPPORTED_HORIZONS as readonly number[]).includes(horizon) ? horizon : null;
}

@Injectable()
export class FixturesCommand implements BotCommand {
  readonly name = 'fixtures';
  readonly description = `Fixture difficulty calendar: /fixtures [${SUPPORTED_HORIZONS.join('|')}]`;
  readonly inMenu = true;

  private readonly logger = new Logger(FixturesCommand.name);

  constructor(private readonly analyticsApiClient: AnalyticsApiClient) {}

  register(bot: Bot): void {
    bot.command(this.name, (ctx) => this.handleCommand(ctx, ctx.match.trim()));
  }

  private async handleCommand(ctx: Context, rawArgument: string): Promise<void> {
    const horizon = parseHorizon(rawArgument);
    if (horizon === null) {
      await ctx.reply(FIXTURES_USAGE);
      return;
    }

    try {
      const teamDifficultyItems = await this.analyticsApiClient.fixtureDifficulty(horizon);
      await ctx.reply(formatFixtures(teamDifficultyItems), { parse_mode: 'HTML' });
    } catch (error) {
      this.logger.error(`/fixtures failed: ${(error as Error).message}`);
      await ctx.reply(error instanceof AnalyticsUnavailableError ? UNAVAILABLE_TEXT : FAILED_TEXT);
    }
  }
}
