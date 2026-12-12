import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../admin/internal-key.guard';
import { PlayerSnapshotsQueryDto } from './dto/player-snapshots-query.dto';
import { PlayerStatsQueryDto } from './dto/player-stats-query.dto';
import { InternalApiService } from './internal-api.service';

@ApiTags('internal')
@ApiSecurity('internal-key')
@Controller('internal')
@UseGuards(InternalApiKeyGuard)
export class InternalApiController {
  constructor(private readonly internalApiService: InternalApiService) {}

  @Get('players')
  @ApiOperation({ summary: 'All players (fields needed for calculations, without raw)' })
  players() {
    return this.internalApiService.players();
  }

  @Get('teams')
  @ApiOperation({ summary: 'All teams (without raw)' })
  teams() {
    return this.internalApiService.teams();
  }

  @Get('gameweeks')
  @ApiOperation({ summary: 'All gameweeks (without raw)' })
  gameweeks() {
    return this.internalApiService.gameweeks();
  }

  @Get('fixtures')
  @ApiOperation({ summary: 'All fixtures with team difficulty' })
  fixtures() {
    return this.internalApiService.fixtures();
  }

  @Get('player-stats')
  @ApiOperation({ summary: 'Player match history for a range of rounds (max 10 rounds)' })
  playerStats(@Query() query: PlayerStatsQueryDto) {
    return this.internalApiService.playerStats(query.round_from, query.round_to);
  }

  @Get('player-snapshots')
  @ApiOperation({ summary: 'Daily player snapshots for the last N days (default 14, max 90)' })
  playerSnapshots(@Query() query: PlayerSnapshotsQueryDto) {
    return this.internalApiService.playerSnapshots(query.days);
  }

  @Get('element-types')
  @ApiOperation({ summary: 'Player positions: 1 GKP, 2 DEF, 3 MID, 4 FWD' })
  elementTypes() {
    return this.internalApiService.elementTypes();
  }
}
