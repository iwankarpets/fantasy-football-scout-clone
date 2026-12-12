import { Controller, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { RunSyncQueryDto } from './dto/run-sync-query.dto';
import { SyncService } from './sync.service';

@ApiTags('sync')
@ApiSecurity('internal-key')
@Controller('internal')
@UseGuards(InternalApiKeyGuard)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post('sync')
  @ApiOperation({
    summary: 'Run sync from ingestion-service',
    description:
      'Reloads reference data (teams, gameweeks, players, fixtures, element types) and ' +
      'player match history into the local read tables. Does not recalculate metrics: ' +
      'use POST /internal/metrics/recalculate for that.',
  })
  run(@Query() query: RunSyncQueryDto) {
    return this.syncService.run({
      reference: true,
      history: true,
      fullHistory: query.full ?? false,
    });
  }
}
