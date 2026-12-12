import { Injectable, Logger } from '@nestjs/common';
import { Bot, CallbackQueryContext, CommandContext, Context, GrammyError } from 'grammy';
import type { User } from 'grammy/types';
import { BotCommand } from './bot-command.interface';
import {
  SettingsView,
  UpdateSettingsInput,
  UserApiClient,
} from '../../clients/user-api/user-api.client';
import {
  QUIET_PRESETS,
  REMINDER_OPTIONS,
  SettingsMessage,
  TOGGLE_FIELDS,
  renderSettings,
} from '../formatters/settings.formatter';
import {
  SERVICE_UNAVAILABLE_MESSAGE,
  SETTINGS_ACTION_TYPE,
  SETTINGS_CALLBACK_PATTERN,
} from './commands.constatnts';

@Injectable()
export class SettingsCommand implements BotCommand {
  readonly name = 'settings';
  readonly description = 'Notification settings';
  readonly inMenu = true;

  private readonly logger = new Logger(SettingsCommand.name);

  constructor(private readonly userApiClient: UserApiClient) {}

  register(bot: Bot): void {
    bot.command(this.name, (ctx) => this.handleCommand(ctx));
    bot.callbackQuery(SETTINGS_CALLBACK_PATTERN, (ctx) => this.handleCallback(ctx));
  }

  private async handleCommand(ctx: CommandContext<Context>): Promise<void> {
    const telegramUser = ctx.from;
    if (!telegramUser) {
      return;
    }

    try {
      const userId = await this.resolveUserId(telegramUser);
      const settings = await this.userApiClient.getSettings(userId);
      const settingsMessage = renderSettings(settings);
      await ctx.reply(settingsMessage.text, { reply_markup: settingsMessage.keyboard });
    } catch (error) {
      this.logger.error(
        `/settings failed for telegram_id=${telegramUser.id}: ${(error as Error).message}`,
      );
      await ctx.reply(SERVICE_UNAVAILABLE_MESSAGE);
    }
  }

  private async handleCallback(ctx: CallbackQueryContext<Context>): Promise<void> {
    const telegramUser = ctx.from;
    const [, actionType, actionValue] = ctx.match as RegExpMatchArray;

    try {
      const userId = await this.resolveUserId(telegramUser);
      const currentSettings = await this.userApiClient.getSettings(userId);
      const settingsPatch = this.buildSettingsPatch(currentSettings, actionType, actionValue);

      if (!settingsPatch) {
        await ctx.answerCallbackQuery();
        return;
      }

      const updatedSettings = await this.userApiClient.updateSettings(userId, settingsPatch);
      const settingsMessage = renderSettings(updatedSettings);
      await this.editSettingsMessage(ctx, settingsMessage);
      await ctx.answerCallbackQuery();
    } catch (error) {
      this.logger.error(
        `settings callback failed for telegram_id=${telegramUser.id}: ${(error as Error).message}`,
      );
      await ctx.answerCallbackQuery({ text: SERVICE_UNAVAILABLE_MESSAGE, show_alert: true });
    }
  }

  /** The user id comes from user-service by the telegram_id of the incoming message; nobody types it manually. */
  private async resolveUserId(telegramUser: User): Promise<string> {
    const { user } = await this.userApiClient.start({
      telegram_id: telegramUser.id,
      username: telegramUser.username ?? null,
      language: telegramUser.language_code ?? null,
    });
    return user.id;
  }

  private buildSettingsPatch(
    currentSettings: SettingsView,
    actionType: string,
    actionValue: string,
  ): UpdateSettingsInput | null {
    if (actionType === SETTINGS_ACTION_TYPE.toggle) {
      const toggleField = TOGGLE_FIELDS[actionValue as keyof typeof TOGGLE_FIELDS];
      return toggleField ? { [toggleField]: !currentSettings[toggleField] } : null;
    }

    if (actionType === SETTINGS_ACTION_TYPE.reminder) {
      const reminderHours = Number(actionValue);
      if (!(REMINDER_OPTIONS as readonly number[]).includes(reminderHours)) {
        return null;
      }
      const updatedReminderHours = new Set(currentSettings.deadline_reminder_hours);
      if (!updatedReminderHours.delete(reminderHours)) {
        updatedReminderHours.add(reminderHours);
      }
      return { deadline_reminder_hours: [...updatedReminderHours] };
    }

    if (actionType === SETTINGS_ACTION_TYPE.quietHours) {
      const quietPreset = QUIET_PRESETS[actionValue];
      return quietPreset ? { quiet_from: quietPreset.from, quiet_to: quietPreset.to } : null;
    }

    return null;
  }

  private async editSettingsMessage(
    ctx: CallbackQueryContext<Context>,
    settingsMessage: SettingsMessage,
  ): Promise<void> {
    try {
      await ctx.editMessageText(settingsMessage.text, {
        reply_markup: settingsMessage.keyboard,
      });
    } catch (error) {
      if (error instanceof GrammyError && error.description.includes('message is not modified')) {
        return;
      }
      throw error;
    }
  }
}
