import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ANALYTICS_QUEUE, RabbitService } from '@app/messaging';
import { EventHandler } from '../event-handler.service';

@Injectable()
export class AnalyticsEventsConsumer implements OnApplicationBootstrap {
  constructor(
    private readonly rabbitService: RabbitService,
    private readonly eventHandler: EventHandler,
  ) {}

  onApplicationBootstrap(): void {
    this.rabbitService.subscribe({
      queue: ANALYTICS_QUEUE,
      handler: (event) => this.eventHandler.handle(event),
    });
  }
}
