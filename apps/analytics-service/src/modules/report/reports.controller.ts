import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { StoredReport } from './reports.types';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@ApiSecurity('internal-key')
@Controller()
@UseGuards(InternalApiKeyGuard)
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('reports/latest')
  @ApiOperation({
    summary: 'Gameweek report for the upcoming deadline',
    description:
      'Generated on first request if it does not exist yet. 404 while metrics are not ready.',
  })
  latest(): Promise<StoredReport> {
    return this.service.getLatest();
  }

  @Post('internal/reports/generate')
  @ApiOperation({ summary: 'Regenerate the report for the upcoming gameweek' })
  generate(): Promise<StoredReport> {
    return this.service.generate();
  }
}
