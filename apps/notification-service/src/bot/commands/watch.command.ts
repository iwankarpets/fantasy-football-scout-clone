import { Injectable, Logger } from '@nestjs/common';
import { Bot, CallbackQueryContext, CommandContext, Context, InlineKeyboard } from 'grammy';
import type { User } from 'grammy/types';
import { BotCommand } from './bot-command.interface';
import { AnalyticsApiClient } from '../../clients/analytics-api/analytics-api.client';
import { PlayerSearchItem } from '../../clients/analytics-api/analytics-api.types';
import { UserApiClient } from '../../clients/user-api/user-api.client';
import { formatPlayerLabel } from '../formatters/watch.formatter';
import { editMessageSafe } from '../utils/edit-message';

const PLAYER_SEARCH_LIMIT = 5;
const MIN_SEARCH_QUERY_LENGTH = 2;
const WATCHLIST_KEYWORD = 'list';

const SERVICE_UNAVAILABLE_MESSAGE =
  'The service is temporarily unavailable, please try again later.';
const WATCH_USAGE_MESSAGE =
  'To follow a player, type /watch and a name, for example: /watch salah.\n' +
  'Your watchlist: /watch without a name.';

const WATCH_CALLBACK_PATTERN = /^watch:(add|rm):(\d+)$/;

type WatchCallbackAction = 'add' | 'rm';

interface RenderedMessage {
  text: string;
  keyboard?: InlineKeyboard;
}

function buildWatchCallbackData(action: WatchCallbackAction, playerId: number): string {
  return `watch:${action}:${playerId}`;
}

function buildWatchConfirmationText(isNewlyAdded: boolean, playerDescription: string): string {
  const prefix = isNewlyAdded ? '✅ Now following' : 'ℹ️ Already following';
  return `${prefix}: ${playerDescription}`;
}

@Injectable()
export class WatchCommand implements BotCommand {
  readonly name = 'watch';
  readonly description = 'Watchlist: /watch [player name]';
  readonly inMenu = true;

  private readonly logger = new Logger(WatchCommand.name);

  constructor(
    private readonly userApiClient: UserApiClient,
    private readonly analyticsApiClient: AnalyticsApiClient,
  ) {}

  register(bot: Bot): void {
    bot.command(this.name, (ctx) => this.handleCommand(ctx));
    bot.callbackQuery(WATCH_CALLBACK_PATTERN, (ctx) => this.handleCallback(ctx));
  }

  private async handleCommand(ctx: CommandContext<Context>): Promise<void> {
    const telegramUser = ctx.from;
    if (!telegramUser) {
      return;
    }

    try {
      await this.processCommand(ctx, telegramUser, ctx.match.trim());
    } catch (error) {
      this.logger.error(
        `/watch failed for telegram_id=${telegramUser.id}: ${(error as Error).message}`,
      );
      await ctx.reply(SERVICE_UNAVAILABLE_MESSAGE);
    }
  }

  private async handleCallback(ctx: CallbackQueryContext<Context>): Promise<void> {
    // Answer immediately so the button does not keep spinning longer than necessary
    await ctx.answerCallbackQuery().catch(() => undefined);

    const telegramUser = ctx.from;
    if (!telegramUser) {
      return;
    }

    const [, action, rawPlayerId] = ctx.match as RegExpMatchArray;

    try {
      await this.processCallback(
        ctx,
        telegramUser,
        action as WatchCallbackAction,
        Number(rawPlayerId),
      );
    } catch (error) {
      this.logger.error(
        `watch callback failed for telegram_id=${telegramUser.id}: ${(error as Error).message}`,
      );
      await ctx.reply(SERVICE_UNAVAILABLE_MESSAGE);
    }
  }

  private async processCommand(
    ctx: Context,
    telegramUser: User,
    searchQuery: string,
  ): Promise<void> {
    const userId = await this.userApiClient.resolveUserId(telegramUser);

    if (searchQuery === '' || searchQuery.toLowerCase() === WATCHLIST_KEYWORD) {
      const watchlistMessage = await this.renderWatchlist(userId);
      await ctx.reply(watchlistMessage.text, { reply_markup: watchlistMessage.keyboard });
      return;
    }

    if (searchQuery.length < MIN_SEARCH_QUERY_LENGTH) {
      await ctx.reply(WATCH_USAGE_MESSAGE);
      return;
    }

    const candidates = await this.analyticsApiClient.search(searchQuery, PLAYER_SEARCH_LIMIT);

    if (candidates.length === 0) {
      await ctx.reply(
        `Could not find a player "${searchQuery}". Try spelling the surname differently.`,
      );
      return;
    }

    if (candidates.length === 1) {
      const [player] = candidates;
      const { changed: isNewlyAdded } = await this.userApiClient.addToWatchlist(userId, player.id);
      await ctx.reply(buildWatchConfirmationText(isNewlyAdded, formatPlayerLabel(player)));
      return;
    }

    const keyboard = new InlineKeyboard();
    for (const candidate of candidates) {
      keyboard
        .text(formatPlayerLabel(candidate), buildWatchCallbackData('add', candidate.id))
        .row();
    }
    await ctx.reply('I found several players, please choose one:', { reply_markup: keyboard });
  }

  private async processCallback(
    ctx: Context,
    telegramUser: User,
    action: WatchCallbackAction,
    playerId: number,
  ): Promise<void> {
    const userId = await this.userApiClient.resolveUserId(telegramUser);

    if (action === 'add') {
      const { changed: isNewlyAdded } = await this.userApiClient.addToWatchlist(userId, playerId);
      const [player] = await this.analyticsApiClient
        .playersByIds([playerId])
        .catch(() => [] as PlayerSearchItem[]);
      const playerDescription = player ? formatPlayerLabel(player) : `#${playerId}`;
      await editMessageSafe(ctx, buildWatchConfirmationText(isNewlyAdded, playerDescription));
      return;
    }

    await this.userApiClient.removeFromWatchlist(userId, playerId);
    const watchlistMessage = await this.renderWatchlist(userId);
    await editMessageSafe(ctx, watchlistMessage.text, watchlistMessage.keyboard);
  }

  private async renderWatchlist(userId: string): Promise<RenderedMessage> {
    const watchlistItems = await this.userApiClient.getWatchlist(userId);
    if (watchlistItems.length === 0) {
      return { text: `Your watchlist is empty.\n\n${WATCH_USAGE_MESSAGE}` };
    }

    const watchedPlayerIds = watchlistItems.map((item) => item.player_id);
    // If analytics is unavailable the list is still shown, just without player names
    const watchedPlayers = await this.analyticsApiClient
      .playersByIds(watchedPlayerIds)
      .catch((error: Error) => {
        this.logger.warn(`player names unavailable: ${error.message}`);
        return [] as PlayerSearchItem[];
      });
    const playerById = new Map(watchedPlayers.map((player) => [player.id, player]));

    const playerLines: string[] = [];
    const keyboard = new InlineKeyboard();
    watchedPlayerIds.forEach((playerId, index) => {
      const player = playerById.get(playerId);
      playerLines.push(
        `${index + 1}. ${player ? formatPlayerLabel(player) : `Player #${playerId}`}`,
      );
      keyboard
        .text(
          `✖ ${player ? player.web_name : `#${playerId}`}`,
          buildWatchCallbackData('rm', playerId),
        )
        .row();
    });

    return {
      text:
        `Your watchlist (${watchedPlayerIds.length}):\n${playerLines.join('\n')}\n\n` +
        'Tap a button to remove a player.',
      keyboard,
    };
  }
}
