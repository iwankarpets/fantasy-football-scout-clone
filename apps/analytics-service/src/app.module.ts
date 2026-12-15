import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MessagingModule } from '@app/messaging';
import configuration from './config/configuration';
import { createMessagingOptions } from './config/messaging.config';
import { createTypeOrmOptions } from './config/typeorm.config';
import { CompareModule } from './modules/compare/compare.module';
import { PlayersModule } from './modules/players/players.module';
import { ReportsModule } from './modules/report/reports.module';
import { SyncModule } from './modules/sync/sync.module';
import { HealthModule } from './health/health.module';
import { EventsModule } from './events/events.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['apps/analytics-service/.env', '.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createTypeOrmOptions,
    }),
    MessagingModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createMessagingOptions,
    }),
    PlayersModule,
    SyncModule,
    CompareModule,
    ReportsModule,
    HealthModule,
    EventsModule,
  ],
})
export class AppModule {}
