import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

export class OutboxCleanupQueryDto {
  @ApiPropertyOptional({
    description: 'Retention for regular events in days (default 7); dedup_key events keep 30',
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  days?: number;
}
