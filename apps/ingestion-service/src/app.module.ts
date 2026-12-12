import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MessagingModule } from '@app/messaging/messaging.module';
import { AdminModule } from './admin/admin.module';
import { FplApiModule } from './clients/fpl-api/fpl-api.module';
import { createBullOptions } from './config/bull.config';
import configuration from './config/configuration';
import { createMessagingOptions } from './config/messaging.config';
import { createTypeOrmOptions } from './config/typeorm.config';
import { EventsModule } from './events/events.module';
import { JobsModule } from './jobs/jobs.module';
import { ChangesModule } from './modules/changes/changes.module';
import { FixturesModule } from './modules/fixtures/fixtures.module';
import { GameweeksModule } from './modules/gameweeks/gameweeks.module';
import { InternalApiModule } from './modules/internal-api/internal-api.module';
import { PlayersModule } from './modules/players/players.module';
import { SyncRunsModule } from './modules/sync-runs/sync-runs.module';
import { TeamsModule } from './modules/teams/teams.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['apps/ingestion-service/.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createTypeOrmOptions,
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createBullOptions,
    }),
    MessagingModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createMessagingOptions,
    }),
    FplApiModule,
    JobsModule,
    EventsModule,
    AdminModule,
    PlayersModule,
    TeamsModule,
    FixturesModule,
    GameweeksModule,
    ChangesModule,
    SyncRunsModule,
    SchedulerModule,
    InternalApiModule,
    HealthModule,
  ],
})
export class AppModule {}
