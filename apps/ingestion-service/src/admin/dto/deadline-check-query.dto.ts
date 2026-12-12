import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsOptional } from 'class-validator';

export class DeadlineCheckQueryDto {
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    example: '2026-11-20T10:00:00Z',
    description: 'ISO date to simulate the current time (for testing thresholds)',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  now?: Date;
}
