import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MessagingModule } from '@app/messaging';
import { BotModule } from './bot/bot.module';
import configuration from './config/configuration';
import { createMessagingOptions } from './config/messaging.config';
import { createTypeOrmOptions } from './config/typeorm.config';
import { EventsModule } from './events/events.module';
import { RedisModule } from './redis/redis.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['apps/notification-service/.env', '.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createTypeOrmOptions,
    }),
    MessagingModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createMessagingOptions,
    }),
    RedisModule,
    EventsModule,
    BotModule,
    HealthModule,
  ],
})
export class AppModule {}
