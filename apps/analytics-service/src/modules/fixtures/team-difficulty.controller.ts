import { Controller, Get, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { TeamDifficultyService } from './team-difficulty.service';
import { TeamDifficultyDto } from './dto/team-difficulty.dto';
import { DifficultyQueryDto } from './dto/difficulty-query.dto';

@ApiTags('fixtures')
@ApiSecurity('internal-key')
@Controller()
@UseGuards(InternalApiKeyGuard)
export class TeamDifficultyController {
  constructor(private readonly service: TeamDifficultyService) {}

  @Post('internal/fixtures/difficulty/recalculate')
  @ApiOperation({ summary: 'Recalculate team fixture difficulty (horizons 3 and 5)' })
  recalculate() {
    return this.service.recalculate();
  }

  @Get('fixtures/difficulty')
  @ApiOperation({
    summary: 'Fixture difficulty by team, easiest first',
    description: 'Average FPL difficulty (1 easy, 5 hard) of upcoming matches in the window.',
  })
  @ApiOkResponse({ type: [TeamDifficultyDto] })
  list(@Query() query: DifficultyQueryDto) {
    return this.service.listLatest(query.horizon);
  }
}
