import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import {
  DEFAULT_TOP_LIMIT,
  MAX_TOP_LIMIT,
  POSITIONS,
  Position,
  TOP_METRICS,
  TopMetric,
} from '../top-metrics';

export class PlayerTopQueryDto {
  @ApiPropertyOptional({ enum: TOP_METRICS })
  @IsOptional()
  @IsIn(TOP_METRICS)
  metric?: TopMetric;

  @ApiPropertyOptional({ enum: POSITIONS })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value))
  @IsIn(POSITIONS)
  position?: Position;

  @ApiPropertyOptional({
    description: `Default ${DEFAULT_TOP_LIMIT}, max ${MAX_TOP_LIMIT}`,
    minimum: 1,
    maximum: MAX_TOP_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_TOP_LIMIT)
  limit?: number;

  @ApiPropertyOptional({ description: 'Default: latest calculated', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  gameweek?: number;
}
