import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Bot, BotError, GrammyError, HttpError } from 'grammy';
import { autoRetry } from '@grammyjs/auto-retry';
import { runWithCorrelationId, toUserMessage } from '@app/common';
import { BOT_COMMANDS, BotCommand } from './commands';
import { RateLimitService } from './rate-limit/rate-limit.service';

const HELP_COMMAND_NAME = 'help';
const HELP_COMMAND_DESCRIPTION = 'List of commands';
const TELEGRAM_FORBIDDEN_ERROR_CODE = 403;
const POLLING_MODE = 'polling';
const WEBHOOK_MODE = 'webhook';
type BotMode = typeof POLLING_MODE | typeof WEBHOOK_MODE;

interface MenuCommand {
  command: string;
  description: string;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function getErrorStack(error: unknown): string | undefined {
  return error instanceof Error ? error.stack : undefined;
}

@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BotService.name);
  readonly bot: Bot;
  private readonly mode: BotMode;
  private readonly webhookUrl?: string;
  private readonly webhookSecret?: string;

  constructor(
    configService: ConfigService,
    @Inject(BOT_COMMANDS) private readonly botCommands: BotCommand[],
    private readonly rateLimitService: RateLimitService,
  ) {
    this.bot = new Bot(configService.getOrThrow<string>('bot.token'));
    this.mode =
      configService.get<string>('BOT_MODE') === WEBHOOK_MODE ? WEBHOOK_MODE : POLLING_MODE;
    if (this.mode === WEBHOOK_MODE) {
      this.webhookUrl = configService.getOrThrow<string>('BOT_WEBHOOK_URL');
      this.webhookSecret = configService.getOrThrow<string>('BOT_WEBHOOK_SECRET');
    }
  }

  onModuleInit(): void {
    this.configureApiRetries();
    this.registerMiddlewares();
    this.registerCommands();
    this.registerErrorHandler();
    this.startPolling();
    void (this.mode === WEBHOOK_MODE ? this.startWebhook() : this.startPolling());
  }

  async onModuleDestroy(): Promise<void> {
    if (this.mode === WEBHOOK_MODE) {
      await this.bot.stop();
    }
  }

  get isWebhookMode(): boolean {
    return this.mode === WEBHOOK_MODE;
  }

  private async startWebhook(): Promise<void> {
    try {
      await this.bot.init();
      await this.bot.api.setWebhook(this.webhookUrl!, {
        secret_token: this.webhookSecret,
        allowed_updates: ['message', 'callback_query'],
      });
      this.logger.log(`Webhook set: ${this.webhookUrl} (@${this.bot.botInfo.username})`);
      void this.publishMenu();
    } catch (error) {
      this.logger.error(
        `Could not set the webhook: ${getErrorMessage(error)}`,
        getErrorStack(error),
      );
    }
  }

  private configureApiRetries(): void {
    this.bot.api.config.use(autoRetry());
  }

  private registerMiddlewares(): void {
    this.bot.use((ctx, next) => runWithCorrelationId(() => next()));
    this.bot.use(this.rateLimitService.middleware());
  }

  private registerCommands(): void {
    for (const botCommand of this.botCommands) {
      botCommand.register(this.bot);
    }
    this.bot.command(HELP_COMMAND_NAME, (ctx) => ctx.reply(this.buildHelpText()));
  }

  private registerErrorHandler(): void {
    this.bot.catch((botError) => this.handleBotError(botError));
  }

  private async handleBotError(botError: BotError): Promise<void> {
    const { error, ctx } = botError;
    const updateId = ctx.update.update_id;

    if (error instanceof GrammyError && error.error_code === TELEGRAM_FORBIDDEN_ERROR_CODE) {
      this.logger.warn(`User blocked the bot (update ${updateId})`);
      return;
    }

    if (error instanceof GrammyError) {
      this.logger.error(
        `Telegram API error (update ${updateId}): ${error.description}`,
        error.stack,
      );
    } else if (error instanceof HttpError) {
      this.logger.error(
        `No connection to Telegram (update ${updateId}): ${error.message}`,
        error.stack,
      );
    } else if (error instanceof Error) {
      this.logger.error(`Handler error (update ${updateId}): ${error.message}`, error.stack);
    } else {
      this.logger.error(`Unknown error (update ${updateId}): ${String(error)}`);
    }

    try {
      await ctx.reply(toUserMessage(error));
    } catch {
      this.logger.warn(`Could not send the error message to the user (update ${updateId})`);
    }
  }

  private startPolling(): void {
    this.bot
      .start({
        onStart: (botInfo) => {
          this.logger.log(`Bot started: @${botInfo.username}`);
          void this.publishMenu();
        },
      })
      .catch((error: unknown) => {
        this.logger.error(
          `Could not start the bot: ${getErrorMessage(error)}`,
          getErrorStack(error),
        );
      });
  }

  private async publishMenu(): Promise<void> {
    const menuCommands: MenuCommand[] = this.botCommands
      .filter((botCommand) => botCommand.inMenu)
      .map((botCommand) => ({ command: botCommand.name, description: botCommand.description }));
    menuCommands.push({ command: HELP_COMMAND_NAME, description: HELP_COMMAND_DESCRIPTION });

    try {
      await this.bot.api.setMyCommands(menuCommands);
      this.logger.log(`Command menu updated (${menuCommands.length})`);
    } catch (error) {
      this.logger.warn(`Could not update the command menu: ${getErrorMessage(error)}`);
    }
  }

  private buildHelpText(): string {
    const commandLines = this.botCommands
      .filter((botCommand) => botCommand.inMenu)
      .map((botCommand) => `/${botCommand.name} — ${botCommand.description}`);
    return [
      'Commands:',
      ...commandLines,
      `/${HELP_COMMAND_NAME} — ${HELP_COMMAND_DESCRIPTION}`,
    ].join('\n');
  }
}
