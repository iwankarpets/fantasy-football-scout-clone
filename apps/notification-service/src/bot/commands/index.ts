import { CompareCommand } from './compare.command';
import { ReportCommand } from './report.command';
import { SettingsCommand } from './settings.command';
import { StartCommand } from './start.command';
import { TopCommand } from './top.command';
import { WatchCommand } from './watch.command';
import { FixturesCommand } from './fixtures.command';
import { HelpCommand } from './help.command';
/** Новая команда: создайте класс и добавьте его сюда, больше нигде регистрировать не нужно */
export const COMMANDS = [
  StartCommand,
  TopCommand,
  ReportCommand,
  CompareCommand,
  WatchCommand,
  SettingsCommand,
  FixturesCommand,
  HelpCommand,
];

export * from './bot-command.interface';
