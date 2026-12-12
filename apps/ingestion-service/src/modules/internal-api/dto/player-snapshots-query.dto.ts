import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { DEFAULT_SNAPSHOT_DAYS, MAX_SNAPSHOT_DAYS } from '../internal-api.constants';

export class PlayerSnapshotsQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_SNAPSHOT_DAYS,
    default: DEFAULT_SNAPSHOT_DAYS,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_SNAPSHOT_DAYS)
  days?: number;
}
