import { Injectable, Logger } from '@nestjs/common';
import { Bot, Context, InlineKeyboard } from 'grammy';
import { BotCommand } from './bot-command.interface';
import {
  AnalyticsApiClient,
  AnalyticsUnavailableError,
} from '../../clients/analytics-api/analytics-api.client';
import { PlayerSearchItem } from '../../clients/analytics-api/analytics-api.types';
import { formatCompare } from '../formatters/compare.formatter';
import { formatPlayerLabel } from '../formatters/watch.formatter';
import { COMPARE_USAGE, MAX_PLAYERS, MIN_PLAYERS, parseCompareNames } from '../args/compare.args';
import { FAILED_TEXT, UNAVAILABLE_TEXT } from './messages';
import { COMPARE_CALLBACK_PATTERN, COMPARE_CALLBACK_PREFIX } from './commands.constatnts';

const PLAYER_SEARCH_LIMIT = 5;

interface AmbiguousName {
  name: string;
  candidates: PlayerSearchItem[];
}

function buildCompareCallbackData(playerIds: number[]): string {
  return `${COMPARE_CALLBACK_PREFIX}${playerIds.join('-')}`;
}

function parseCompareCallbackData(encodedPlayerIds: string): number[] {
  return encodedPlayerIds.split('-').map(Number);
}

@Injectable()
export class CompareCommand implements BotCommand {
  readonly name = 'compare';
  readonly description = 'Compare players: /compare salah saka';
  readonly inMenu = true;

  private readonly logger = new Logger(CompareCommand.name);

  constructor(private readonly analyticsApiClient: AnalyticsApiClient) {}

  register(bot: Bot): void {
    bot.command(this.name, async (ctx) => {
      try {
        await this.handleCommand(ctx, ctx.match.trim());
      } catch (error) {
        await this.replyWithFailure(ctx, '/compare', error);
      }
    });

    // The user picked one of several matching players from the inline keyboard.
    bot.callbackQuery(COMPARE_CALLBACK_PATTERN, async (ctx) => {
      await ctx.answerCallbackQuery().catch(() => undefined);
      try {
        await this.sendComparison(ctx, parseCompareCallbackData(ctx.match[1]));
        await ctx.deleteMessage().catch(() => undefined);
      } catch (error) {
        await this.replyWithFailure(ctx, 'compare callback', error);
      }
    });
  }

  private async handleCommand(ctx: Context, rawArguments: string): Promise<void> {
    const parsedArguments = parseCompareNames(rawArguments);
    if (!parsedArguments.ok) {
      await ctx.reply(`${parsedArguments.problem}\n\n${COMPARE_USAGE}`);
      return;
    }

    const searchResults = await Promise.all(
      parsedArguments.names.map(async (name) => ({
        name,
        candidates: await this.analyticsApiClient.search(name, PLAYER_SEARCH_LIMIT),
      })),
    );

    const resolvedPlayerIds: number[] = [];
    const unmatchedNames: string[] = [];
    const ambiguousNames: AmbiguousName[] = [];

    for (const { name, candidates } of searchResults) {
      if (candidates.length === 0) {
        unmatchedNames.push(name);
      } else if (candidates.length === 1) {
        resolvedPlayerIds.push(candidates[0].id);
      } else {
        const exactMatches = candidates.filter(
          (candidate) => candidate.web_name.toLowerCase() === name.toLowerCase(),
        );
        if (exactMatches.length === 1) {
          resolvedPlayerIds.push(exactMatches[0].id);
        } else {
          ambiguousNames.push({ name, candidates });
        }
      }
    }

    if (unmatchedNames.length > 0) {
      await ctx.reply(
        `Could not find: ${unmatchedNames.join(', ')}. Try spelling the surname differently.`,
      );
      return;
    }

    if (ambiguousNames.length >= 2) {
      const ambiguousNamesText = ambiguousNames.map((entry) => entry.name).join(', ');
      await ctx.reply(
        `Several names match more than one player: ${ambiguousNamesText}. ` +
          'Please be more specific, for example add a first name: Bruno Fernandes.',
      );
      return;
    }

    if (ambiguousNames.length === 1) {
      await this.askToChooseCandidate(ctx, ambiguousNames[0], resolvedPlayerIds);
      return;
    }

    const comparedPlayerIds = [...new Set(resolvedPlayerIds)];
    if (comparedPlayerIds.length < MIN_PLAYERS) {
      await ctx.reply(
        `At least ${MIN_PLAYERS} different players are required.\n\n${COMPARE_USAGE}`,
      );
      return;
    }
    await this.sendComparison(ctx, comparedPlayerIds);
  }

  private async askToChooseCandidate(
    ctx: Context,
    ambiguousName: AmbiguousName,
    resolvedPlayerIds: number[],
  ): Promise<void> {
    const { name, candidates } = ambiguousName;
    const keyboard = new InlineKeyboard();

    for (const candidate of candidates) {
      const comparedPlayerIds = [...new Set([...resolvedPlayerIds, candidate.id])];
      const isValidPlayerCount =
        comparedPlayerIds.length >= MIN_PLAYERS && comparedPlayerIds.length <= MAX_PLAYERS;
      if (isValidPlayerCount) {
        keyboard
          .text(formatPlayerLabel(candidate), buildCompareCallbackData(comparedPlayerIds))
          .row();
      }
    }

    await ctx.reply(`Which player do you mean by "${name}"?`, { reply_markup: keyboard });
  }

  private async sendComparison(ctx: Context, playerIds: number[]): Promise<void> {
    const comparison = await this.analyticsApiClient.compare(playerIds);
    await ctx.reply(formatCompare(comparison), { parse_mode: 'HTML' });
  }

  private async replyWithFailure(
    ctx: Context,
    failedAction: string,
    error: unknown,
  ): Promise<void> {
    this.logger.error(`${failedAction} failed: ${(error as Error).message}`);
    await ctx.reply(error instanceof AnalyticsUnavailableError ? UNAVAILABLE_TEXT : FAILED_TEXT);
  }
}
