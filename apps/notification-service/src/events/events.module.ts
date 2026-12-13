import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../modules/notifications/notifications.module';
import { RecipientsRepository } from '../modules/recipients/recipients.repository';
import { UserSyncService } from '../modules/recipients/user-sync.service';
import { WatchRefsRepository } from '../modules/watch-refs/watch-refs.repository';
import { ProcessedEvent, Recipient, WatchRef } from '../database/entities';
import { UserEventsConsumer } from './consumers/user-events.consumer';
import { EventHandler } from './event-handler.service';
import { ProcessedEventsRepository } from './processed-events.repository';

@Module({
  imports: [NotificationsModule, TypeOrmModule.forFeature([ProcessedEvent, Recipient, WatchRef])],
  providers: [
    ProcessedEventsRepository,
    RecipientsRepository,
    WatchRefsRepository,
    UserSyncService,
    EventHandler,
    UserEventsConsumer,
  ],
})
export class EventsModule {}
