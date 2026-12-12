import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { parseBooleanQueryParam } from '../common/query-transforms';

export class ForceQueryDto {
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description: 'true: run even if nothing changed (hash match or snapshot already exists)',
  })
  @IsOptional()
  @Transform(parseBooleanQueryParam)
  @IsBoolean()
  force?: boolean;
}
