import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

const parseBooleanQueryParam = ({ value }: { value: unknown }): unknown => {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return value;
};

export class RunSyncQueryDto {
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'true: reload history from round 1. Default: from the last loaded round minus one.',
  })
  @IsOptional()
  @Transform(parseBooleanQueryParam)
  @IsBoolean()
  full?: boolean;
}
