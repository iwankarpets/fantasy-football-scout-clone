import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ParsedEvent } from '@app/messaging';
import { REPORT_READY } from '@app/contracts';
import { NotificationsRepository } from './notifications.repository';

@Injectable()
export class ReportEventsService {
  private readonly logger = new Logger(ReportEventsService.name);

  constructor(private readonly notifications: NotificationsRepository) {}

  async apply(event: ParsedEvent, manager: EntityManager): Promise<void> {
    if (event.type !== REPORT_READY) {
      return;
    }
    const data = event.data;
    const created = await this.notifications.createReportNotifications(
      { gameweek: data.gameweek_number, payload: { ...data } },
      manager,
    );
    this.logger.log(`GW${data.gameweek_number} report ready: ${created} notifications queued`);
  }
}
