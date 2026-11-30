import { ApiPropertyOptional } from '@nestjs/swagger';
import { DIFFICULTY_HORIZONS } from '../team-difficulty.calc';
import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

export class DifficultyQueryDto {
  @ApiPropertyOptional({ enum: [...DIFFICULTY_HORIZONS], default: DIFFICULTY_HORIZONS[0] })
  @IsOptional()
  @Type(() => Number)
  @IsIn(DIFFICULTY_HORIZONS)
  horizon?: number;
}
