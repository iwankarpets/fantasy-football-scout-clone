import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';
import { parseBooleanQueryParam, parseIntegerListQueryParam } from '../common/query-transforms';

export class PlayerHistoryQueryDto {
  @ApiPropertyOptional({
    description: 'Only the first N players (useful for dry runs)',
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({
    type: String,
    example: '12,57,301',
    description: 'Comma-separated player IDs (to retry missing ones)',
  })
  @IsOptional()
  @Transform(parseIntegerListQueryParam)
  @IsInt({ each: true })
  @Min(1, { each: true })
  ids?: number[];

  @ApiPropertyOptional({
    type: Boolean,
    description:
      'true: only players with completed matches that are not yet in player_gameweek_stats',
  })
  @IsOptional()
  @Transform(parseBooleanQueryParam)
  @IsBoolean()
  onlyNew?: boolean;

  @ApiPropertyOptional({
    description: 'Time window for onlyNew in days (default is 3)',
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  days?: number;
}
