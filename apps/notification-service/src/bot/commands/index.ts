import { CompareCommand } from './compare.command';
import { ReportCommand } from './report.command';
import { SettingsCommand } from './settings.command';
import { StartCommand } from './start.command';
import { TopCommand } from './top.command';
import { WatchCommand } from './watch.command';
import { FixturesCommand } from './fixtures.command';

export const COMMANDS = [
  StartCommand,
  TopCommand,
  ReportCommand,
  CompareCommand,
  WatchCommand,
  SettingsCommand,
  FixturesCommand,
];

export * from './bot-command.interface';
