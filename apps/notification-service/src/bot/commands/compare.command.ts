import { Injectable, Logger } from '@nestjs/common';
import { Bot, Context, InlineKeyboard } from 'grammy';
import { BotCommand } from './bot-command.interface';
import {
  AnalyticsApiClient,
  AnalyticsUnavailableError,
} from '../../clients/analytics-api/analytics-api.client';
import { PlayerSearchItem } from '../../clients/analytics-api/analytics-api.types';
import { formatCompare } from '../formatters/compare.formatter';
import { playerLabel } from '../formatters/watch.formatter';
import { COMPARE_USAGE, MAX_PLAYERS, MIN_PLAYERS, parseCompareNames } from '../args/compare.args';
import { FAILED_TEXT, UNAVAILABLE_TEXT } from './messages';

const SEARCH_LIMIT = 5;

@Injectable()
export class CompareCommand implements BotCommand {
  readonly name = 'compare';
  readonly description = 'Сравнить игроков: /compare салах сака';
  readonly inMenu = true;

  private readonly logger = new Logger(CompareCommand.name);

  constructor(private readonly analytics: AnalyticsApiClient) {}

  register(bot: Bot) {
    bot.command(this.name, async (ctx) => {
      try {
        await this.onCommand(ctx, ctx.match.trim());
      } catch (e) {
        await this.fail(ctx, '/compare', e);
      }
    });

    // Выбор среди нескольких совпадений: id уже найденных игроков зашиты в callback data,
    // поэтому состояние диалога хранить не нужно. Формат: cmp:<id>-<id>[-<id>[-<id>]]
    bot.callbackQuery(/^cmp:(\d+(?:-\d+){1,3})$/, async (ctx) => {
      await ctx.answerCallbackQuery().catch(() => undefined);
      try {
        await this.sendComparison(ctx, ctx.match[1].split('-').map(Number));
        await ctx.deleteMessage().catch(() => undefined);
      } catch (e) {
        await this.fail(ctx, 'compare callback', e);
      }
    });
  }

  private async onCommand(ctx: Context, raw: string): Promise<void> {
    const parsed = parseCompareNames(raw);
    if (!parsed.ok) {
      await ctx.reply(`${parsed.problem}\n\n${COMPARE_USAGE}`);
      return;
    }

    const results = await Promise.all(
      parsed.names.map(async (name) => ({
        name,
        found: await this.analytics.search(name, SEARCH_LIMIT),
      })),
    );

    const resolved: number[] = [];
    const notFound: string[] = [];
    const ambiguous: Array<{ name: string; found: PlayerSearchItem[] }> = [];

    for (const { name, found } of results) {
      if (found.length === 0) {
        notFound.push(name);
      } else if (found.length === 1) {
        resolved.push(found[0].id);
      } else {
        const exact = found.filter((p) => p.web_name.toLowerCase() === name.toLowerCase());
        if (exact.length === 1) {
          resolved.push(exact[0].id);
        } else {
          ambiguous.push({ name, found });
        }
      }
    }

    if (notFound.length > 0) {
      await ctx.reply(`Не нашёл: ${notFound.join(', ')}. Попробуй написать фамилию иначе.`);
      return;
    }
    if (ambiguous.length >= 2) {
      await ctx.reply(
        `Несколько имён подходят разным игрокам: ${ambiguous.map((a) => a.name).join(', ')}. ` +
          'Уточни их, например добавь имя: Bruno Fernandes.',
      );
      return;
    }

    if (ambiguous.length === 1) {
      const [{ name, found }] = ambiguous;
      const kb = new InlineKeyboard();
      for (const p of found) {
        const ids = [...new Set([...resolved, p.id])];
        if (ids.length >= MIN_PLAYERS && ids.length <= MAX_PLAYERS) {
          kb.text(playerLabel(p), `cmp:${ids.join('-')}`).row();
        }
      }
      await ctx.reply(`Кого именно имеешь в виду под «${name}»?`, { reply_markup: kb });
      return;
    }

    const ids = [...new Set(resolved)];
    if (ids.length < MIN_PLAYERS) {
      await ctx.reply(`Нужно минимум ${MIN_PLAYERS} разных игрока.\n\n${COMPARE_USAGE}`);
      return;
    }
    await this.sendComparison(ctx, ids);
  }

  private async sendComparison(ctx: Context, ids: number[]): Promise<void> {
    const res = await this.analytics.compare(ids);
    await ctx.reply(formatCompare(res), { parse_mode: 'HTML' });
  }

  private async fail(ctx: Context, what: string, e: unknown): Promise<void> {
    this.logger.error(`${what} failed: ${(e as Error).message}`);
    await ctx.reply(e instanceof AnalyticsUnavailableError ? UNAVAILABLE_TEXT : FAILED_TEXT);
  }
}
