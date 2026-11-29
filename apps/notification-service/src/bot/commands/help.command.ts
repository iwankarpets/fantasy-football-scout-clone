import { Injectable } from '@nestjs/common';
import { Bot } from 'grammy';
import { BotCommand } from './bot-command.interface';

const HELP_TEXT = [
  'Fantasy Scout: разбор туров Fantasy Premier League.',
  '',
  'Команды:',
  '/top [метрика] [позиция] [число]: топ игроков. Метрики: score, form, form3, value, xgi, minutes, ownership. Позиции: gkp, def, mid, fwd. Например: /top mid или /top form fwd 5',
  '/fixtures [3|5]: календарь сложности команд на ближайшие туры',
  '/watch [имя]: следить за игроком; без имени показывает список наблюдения',
  '/settings: настройки уведомлений',
  '/compare: сравнение игроков (скоро)',
  '/report: разбор тура (скоро)',
].join('\n');

@Injectable()
export class HelpCommand implements BotCommand {
  readonly name = 'help';
  readonly description = 'Список команд';
  readonly inMenu = true;

  register(bot: Bot) {
    bot.command(this.name, async (ctx) => {
      await ctx.reply(HELP_TEXT);
    });
  }
}
