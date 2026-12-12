import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ParsedEvent } from '@app/messaging';
import { PlayerEventsService } from '../modules/notifications/player-events.service';
import { UserSyncService } from '../modules/recipients/user-sync.service';
import { ProcessedEventsRepository } from './processed-events.repository';
import { DeadlineEventsService } from '../modules/notifications/deadline-events.service';
import { ReportEventsService } from '../modules/notifications/report-events.service';

const USER_EVENT_PREFIX = 'user.';
const GAMEWEEK_EVENT_PREFIX = 'gameweek.';
const REPORT_EVENT_PREFIX = 'report.';

@Injectable()
export class EventHandler {
  private readonly logger = new Logger(EventHandler.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly processedEventsRepository: ProcessedEventsRepository,
    private readonly userSyncService: UserSyncService,
    private readonly playerEventsService: PlayerEventsService,
    private readonly deadlineEventsService: DeadlineEventsService,
    private readonly reportEventsService: ReportEventsService,
  ) {}

  async handle(event: ParsedEvent): Promise<void> {
    await this.dataSource.transaction(async (entityManager) => {
      const isFirstDelivery = await this.processedEventsRepository.markProcessed(
        event.event_id,
        entityManager,
      );
      if (!isFirstDelivery) {
        this.logger.warn(`Duplicate ${event.type} ${event.event_id}, skipped`);
        return;
      }

      await this.applyEvent(event, entityManager);
    });
  }

  private async applyEvent(event: ParsedEvent, entityManager: EntityManager): Promise<void> {
    if (event.type.startsWith(USER_EVENT_PREFIX)) {
      await this.userSyncService.apply(event, entityManager);
    } else if (event.type.startsWith(GAMEWEEK_EVENT_PREFIX)) {
      await this.deadlineEventsService.apply(event, entityManager);
    } else if (event.type.startsWith(REPORT_EVENT_PREFIX)) {
      await this.reportEventsService.apply(event, entityManager);
    } else {
      await this.playerEventsService.apply(event, entityManager);
    }
  }
}
