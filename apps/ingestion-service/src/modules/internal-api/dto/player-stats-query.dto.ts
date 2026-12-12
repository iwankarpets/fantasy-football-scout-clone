import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { MAX_ROUND_SPAN } from '../internal-api.constants';

export class PlayerStatsQueryDto {
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  round_from!: number;

  @ApiPropertyOptional({
    minimum: 1,
    description: `Default: round_from. At most ${MAX_ROUND_SPAN} rounds per request`,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  round_to?: number;
}
