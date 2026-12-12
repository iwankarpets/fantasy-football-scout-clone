import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { DailySnapshotJob } from '../jobs/daily-snapshot.job';
import { SyncBootstrapJob } from '../jobs/sync-bootstrap.job';
import { SyncFixturesJob } from '../jobs/sync-fixtures.job';
import { SyncPlayerHistoryJob } from '../jobs/sync-player-history.job';
import {
  INGESTION_QUEUE,
  JOB_DAILY_SNAPSHOT,
  JOB_OUTBOX_CLEANUP,
  JOB_SYNC_BOOTSTRAP,
  JOB_SYNC_FIXTURES,
  JOB_SYNC_PLAYER_HISTORY,
} from './scheduler.constants';
import { OutboxCleanupJob } from '../jobs/outbox-cleanup.job';

/** concurrency: 1 → задачи идут строго по одной, запросы к FPL не накладываются. */
@Processor(INGESTION_QUEUE, { concurrency: 1 })
export class IngestionProcessor extends WorkerHost {
  private readonly logger = new Logger(IngestionProcessor.name);

  constructor(
    private readonly bootstrapJob: SyncBootstrapJob,
    private readonly fixturesJob: SyncFixturesJob,
    private readonly snapshotJob: DailySnapshotJob,
    private readonly historyJob: SyncPlayerHistoryJob,
    private readonly outboxCleanupJob: OutboxCleanupJob,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    this.logger.log(`Job ${job.name} (attempt ${job.attemptsMade + 1})`);
    switch (job.name) {
      case JOB_SYNC_BOOTSTRAP:
        return this.bootstrapJob.run();
      case JOB_SYNC_FIXTURES:
        return this.fixturesJob.run();
      case JOB_DAILY_SNAPSHOT:
        return this.snapshotJob.run();
      case JOB_SYNC_PLAYER_HISTORY:
        return this.historyJob.run({ onlyNewMatches: true });
      case JOB_OUTBOX_CLEANUP:
        return this.outboxCleanupJob.run();
      default:
        throw new Error(`Unknown job: ${job.name}`);
    }
  }
}
