import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { DeadlineApproachingV1 } from '@app/contracts';
import { OutboxService } from '../events/outbox/outbox.service';
import { GameweeksService } from '../modules/gameweeks/gameweeks.service';
import { deadlineDedupKey, pickReminderThreshold } from '../utils/deadline-reminders';

export type DeadlineCheckResult =
  | { status: 'no_deadline' }
  | { status: 'not_due'; gameweek: number }
  | { status: 'already_sent' | 'published'; gameweek: number; hours: number };

interface DeadlineCheckOptions {
  now?: Date;
}

type UpcomingDeadline = NonNullable<Awaited<ReturnType<GameweeksService['nextDeadline']>>>;

const MS_PER_SECOND = 1000;

const toEpochSeconds = (date: Date): number => date.getTime() / MS_PER_SECOND;

@Injectable()
export class DeadlineCheckJob {
  private readonly logger = new Logger(DeadlineCheckJob.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly gameweeksService: GameweeksService,
    private readonly outboxService: OutboxService,
  ) {}

  async run(options: DeadlineCheckOptions = {}): Promise<DeadlineCheckResult> {
    const now = options.now ?? new Date();

    const deadline = await this.gameweeksService.nextDeadline(now);
    if (!deadline) {
      return { status: 'no_deadline' };
    }

    const hoursLeft = pickReminderThreshold(toEpochSeconds(now), deadline.deadline_time_epoch);
    if (hoursLeft === null) {
      return { status: 'not_due', gameweek: deadline.id };
    }

    const wasAdded = await this.addReminderToOutbox(deadline, hoursLeft);
    if (wasAdded) {
      this.logger.log(`GW${deadline.id}: reminder for ${hoursLeft}h left added to outbox`);
    }

    return {
      status: wasAdded ? 'published' : 'already_sent',
      gameweek: deadline.id,
      hours: hoursLeft,
    };
  }

  private addReminderToOutbox(deadline: UpcomingDeadline, hoursLeft: number): Promise<boolean> {
    return this.dataSource.transaction((manager) =>
      this.outboxService.add(
        DeadlineApproachingV1,
        {
          gameweek_number: deadline.id,
          deadline_at: deadline.deadline_time.toISOString(),
          hours_left: hoursLeft,
        },
        manager,
        {
          correlationId: randomUUID(),
          dedupKey: deadlineDedupKey(deadline.id, deadline.deadline_time_epoch, hoursLeft),
        },
      ),
    );
  }
}
