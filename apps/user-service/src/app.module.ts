import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MessagingModule } from '@app/messaging';
import configuration from './config/configuration';
import { createMessagingOptions } from './config/messaging.config';
import { createTypeOrmOptions } from './config/typeorm.config';
import { EventsModule } from './events/events.module';
import { SettingsModule } from './modules/settings/settings.module';
import { UsersModule } from './modules/users/users.module';
import { WatchlistModule } from './modules/watchlist/watchlist.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['apps/user-service/.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createTypeOrmOptions,
    }),
    MessagingModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createMessagingOptions,
    }),
    EventsModule,
    SettingsModule,
    UsersModule,
    WatchlistModule,
    HealthModule,
  ],
})
export class AppModule {}
