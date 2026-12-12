import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { DailySnapshotJob } from '../jobs/daily-snapshot.job';
import { DeadlineCheckJob } from '../jobs/deadline-check.job';
import { OutboxCleanupJob } from '../jobs/outbox-cleanup.job';
import { SyncBootstrapJob } from '../jobs/sync-bootstrap.job';
import { SyncFixturesJob } from '../jobs/sync-fixtures.job';
import { SyncPlayerHistoryJob } from '../jobs/sync-player-history.job';
import { SchedulerService } from '../scheduler/scheduler.service';
import { ApiAccessDenied, ApiUpstreamFailures } from './admin-api-responses';
import { DeadlineCheckQueryDto } from './dto/deadline-check-query.dto';
import { ForceQueryDto } from './dto/force-query.dto';
import { OutboxCleanupQueryDto } from './dto/outbox-cleanup-query.dto';
import { PlayerHistoryQueryDto } from './dto/player-history-query.dto';
import { InternalApiKeyGuard } from './internal-key.guard';

@ApiTags('admin')
@ApiSecurity('internal-key')
@Controller('admin')
@UseGuards(InternalApiKeyGuard)
export class AdminController {
  constructor(
    private readonly syncBootstrapJob: SyncBootstrapJob,
    private readonly syncFixturesJob: SyncFixturesJob,
    private readonly syncPlayerHistoryJob: SyncPlayerHistoryJob,
    private readonly dailySnapshotJob: DailySnapshotJob,
    private readonly deadlineCheckJob: DeadlineCheckJob,
    private readonly outboxCleanupJob: OutboxCleanupJob,
    private readonly schedulerService: SchedulerService,
  ) {}

  @Post('sync/bootstrap')
  @ApiOperation({ summary: 'Load bootstrap-static: teams, positions, gameweeks, players' })
  @ApiResponse({
    status: 201,
    description: 'success (with counts) or skipped (hash did not change)',
  })
  @ApiAccessDenied()
  @ApiUpstreamFailures()
  runBootstrap(@Query() query: ForceQueryDto) {
    return this.syncBootstrapJob.run({ force: query.force ?? false });
  }

  @Post('sync/fixtures')
  @ApiOperation({ summary: 'Load fixtures from /fixtures/ (difficulty, score, kickoff time)' })
  @ApiResponse({
    status: 201,
    description: 'success (with count) or skipped (hash did not change)',
  })
  @ApiAccessDenied()
  @ApiUpstreamFailures()
  runFixtures(@Query() query: ForceQueryDto) {
    return this.syncFixturesJob.run({ force: query.force ?? false });
  }

  @Post('snapshot/daily')
  @ApiOperation({
    summary:
      'Daily player snapshot: price, status, ownership (reads from players table, no FPL request)',
  })
  @ApiResponse({
    status: 201,
    description: 'success (with count) or skipped (snapshot for today already exists)',
  })
  @ApiAccessDenied()
  runDailySnapshot(@Query() query: ForceQueryDto) {
    return this.dailySnapshotJob.run({ force: query.force ?? false });
  }

  @Get('schedule')
  @ApiOperation({ summary: 'List scheduled tasks and their next run times' })
  getSchedule() {
    return this.schedulerService.list();
  }

  @Post('sync/player-history')
  @ApiOperation({ summary: 'Load player match history (element-summary) in the background' })
  @ApiResponse({
    status: 201,
    description: 'started: traversal initiated, use runId to check status in sync_runs',
  })
  @ApiAccessDenied()
  runPlayerHistory(@Query() query: PlayerHistoryQueryDto) {
    return this.syncPlayerHistoryJob.start({
      limit: query.limit,
      playerIds: query.ids,
      onlyNewMatches: query.onlyNew ?? false,
      days: query.days,
    });
  }

  @Post('deadline-check')
  @ApiOperation({ summary: 'Run deadline check now (writes gameweek.deadline_approaching if due)' })
  @ApiResponse({
    status: 201,
    description: 'no_deadline | not_due | published | already_sent',
  })
  @ApiAccessDenied()
  runDeadlineCheck(@Query() query: DeadlineCheckQueryDto) {
    return this.deadlineCheckJob.run({ now: query.now });
  }

  @Post('outbox/cleanup')
  @ApiOperation({ summary: 'Delete published outbox events older than the retention period' })
  @ApiResponse({ status: 201, description: 'Counts of deleted rows' })
  @ApiAccessDenied()
  runOutboxCleanup(@Query() query: OutboxCleanupQueryDto) {
    return this.outboxCleanupJob.run({ retentionDays: query.days });
  }
}
