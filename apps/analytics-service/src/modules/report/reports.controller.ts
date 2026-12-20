import { Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { StoredReport } from './reports.types';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@ApiSecurity('internal-key')
@Controller()
@UseGuards(InternalApiKeyGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('reports/latest')
  @ApiOperation({
    summary: 'Gameweek report for the upcoming deadline',
    description:
      'Generated on first request if it does not exist yet. 404 while metrics are not ready.',
  })
  latest(): Promise<StoredReport> {
    return this.reportsService.getLatest();
  }

  @Post('internal/reports/generate')
  @ApiOperation({ summary: 'Regenerate the report for the upcoming gameweek' })
  generate(): Promise<StoredReport> {
    return this.reportsService.generate();
  }

  @Get('reports/:gameweek')
  @ApiOperation({
    summary: 'Stored report for a given gameweek',
    description: 'Never generates anything. 404 if the report does not exist.',
  })
  byGameweek(@Param('gameweek', ParseIntPipe) gameweek: number): Promise<StoredReport> {
    return this.reportsService.getByGameweek(gameweek);
  }
}
