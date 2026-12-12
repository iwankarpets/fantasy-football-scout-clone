import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Context, MiddlewareFn } from 'grammy';
import Redis from 'ioredis';
import { REDIS } from '../../redis/redis.module';

const LIMIT_MESSAGE = 'Too many requests, please slow down.';

@Injectable()
export class RateLimitService {
  private readonly logger = new Logger(RateLimitService.name);
  private readonly windowSeconds: number;
  private readonly maxCommands: number;

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    config: ConfigService,
  ) {
    this.windowSeconds = config.getOrThrow<number>('rateLimit.windowSeconds');
    this.maxCommands = config.getOrThrow<number>('rateLimit.maxCommands');
  }

  middleware(): MiddlewareFn<Context> {
    return async (ctx, next) => {
      const from = ctx.from;
      const isCommand = ctx.message?.text?.startsWith('/') ?? false;
      const isCallback = ctx.callbackQuery !== undefined;

      if (!from || !(isCommand || isCallback)) {
        return next();
      }

      const count = await this.hit(from.id);
      if (count === null || count <= this.maxCommands) {
        return next();
      }

      const firstOverLimit = count === this.maxCommands + 1;
      if (isCallback) {
        await ctx.answerCallbackQuery(firstOverLimit ? { text: LIMIT_MESSAGE } : undefined);
      } else if (firstOverLimit) {
        await ctx.reply(LIMIT_MESSAGE);
      }
    };
  }

  private async hit(telegramId: number): Promise<number | null> {
    const key = `rl:cmd:${telegramId}`;
    try {
      const results = await this.redis
        .multi()
        .set(key, 0, 'EX', this.windowSeconds, 'NX')
        .incr(key)
        .exec();
      const [error, value] = results?.[1] ?? [new Error('empty redis reply'), null];
      if (error) {
        throw error;
      }
      return Number(value);
    } catch (error) {
      this.logger.warn(`rate limit skipped, redis unavailable: ${(error as Error).message}`);
      return null;
    }
  }
}
