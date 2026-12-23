import { Controller, NotFoundException, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { webhookCallback } from 'grammy';
import type { Request, Response } from 'express';
import { BotService } from './bot.service';

@Controller('telegram')
export class TelegramWebhookController {
  private readonly handler?: (req: Request, res: Response) => Promise<unknown>;

  constructor(
    private readonly botService: BotService,
    configService: ConfigService,
  ) {
    if (botService.isWebhookMode) {
      this.handler = webhookCallback(botService.bot, 'express', {
        secretToken: configService.getOrThrow<string>('BOT_WEBHOOK_SECRET'),
      });
    }
  }

  @Post('webhook')
  async handle(@Req() req: Request, @Res() res: Response): Promise<void> {
    if (!this.handler) {
      throw new NotFoundException();
    }
    await this.handler(req, res);
  }
}
