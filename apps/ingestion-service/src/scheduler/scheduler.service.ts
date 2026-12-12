import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { DEADLINE_QUEUE, INGESTION_QUEUE, SCHEDULES } from './scheduler.constants';
import { ScheduledTaskInfo } from './scheduler.types';

type Schedule = (typeof SCHEDULES)[number];
type JobScheduler = Awaited<ReturnType<Queue['getJobSchedulers']>>[number];

const toIsoOrNull = (timestampMs: number | undefined | null): string | null =>
  timestampMs ? new Date(timestampMs).toISOString() : null;

@Injectable()
export class SchedulerService implements OnModuleInit {
  private readonly logger = new Logger(SchedulerService.name);
  private readonly queuesByName: Record<string, Queue>;

  constructor(
    @InjectQueue(INGESTION_QUEUE) ingestionQueue: Queue,
    @InjectQueue(DEADLINE_QUEUE) deadlineQueue: Queue,
    private readonly configService: ConfigService,
  ) {
    this.queuesByName = {
      [INGESTION_QUEUE]: ingestionQueue,
      [DEADLINE_QUEUE]: deadlineQueue,
    };
  }

  async onModuleInit(): Promise<void> {
    const isEnabled = this.configService.getOrThrow<boolean>('scheduler.enabled');

    if (isEnabled) {
      await this.registerAll();
    } else {
      await this.removeAll();
    }
  }

  async list(): Promise<ScheduledTaskInfo[]> {
    const tasks: ScheduledTaskInfo[] = [];

    for (const [queueName, queue] of Object.entries(this.queuesByName)) {
      const jobSchedulers = await queue.getJobSchedulers();
      tasks.push(...jobSchedulers.map((scheduler) => this.toTaskInfo(queueName, scheduler)));
    }

    return tasks;
  }

  private async registerAll(): Promise<void> {
    for (const schedule of SCHEDULES) {
      await this.register(schedule);
    }
    this.logger.log(`Schedule enabled: ${SCHEDULES.map((schedule) => schedule.id).join(', ')}`);
  }

  private async removeAll(): Promise<void> {
    for (const schedule of SCHEDULES) {
      await this.queueFor(schedule.queue).removeJobScheduler(schedule.id);
    }
    this.logger.log('Schedule is disabled (SCHEDULER_ENABLED is not true), tasks removed');
  }

  private register(schedule: Schedule): Promise<unknown> {
    return this.queueFor(schedule.queue).upsertJobScheduler(schedule.id, schedule.repeat, {
      name: schedule.jobName,
      data: {},
      opts: schedule.opts,
    });
  }

  private queueFor(queueName: string): Queue {
    const queue = this.queuesByName[queueName];
    if (!queue) {
      throw new Error(`Unknown queue: ${queueName}`);
    }
    return queue;
  }

  private toTaskInfo(queueName: string, scheduler: JobScheduler): ScheduledTaskInfo {
    return {
      queue: queueName,
      id: scheduler.key,
      name: scheduler.name,
      every: scheduler.every,
      pattern: scheduler.pattern,
      next: toIsoOrNull(scheduler.next),
    };
  }
}
