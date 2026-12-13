import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsApiModule } from '../../clients/analytics-api/analytics-api.module';
import { Notification } from '../../database/entities';
import { DeadlineEventsService } from './deadline-events.service';
import { DeliveryService } from './delivery.service';
import { NotificationsRepository } from './notifications.repository';
import { PlayerEventsService } from './player-events.service';
import { ReportEventsService } from './report-events.service';
import { ReportMessageBuilder } from './report-message.builder';
import { TelegramSender } from './telegram-sender';

@Module({
  imports: [TypeOrmModule.forFeature([Notification]), AnalyticsApiModule],
  providers: [
    NotificationsRepository,
    PlayerEventsService,
    DeadlineEventsService,
    ReportEventsService,
    TelegramSender,
    DeliveryService,
    ReportMessageBuilder,
  ],
  exports: [PlayerEventsService, DeadlineEventsService, ReportEventsService],
})
export class NotificationsModule {}
