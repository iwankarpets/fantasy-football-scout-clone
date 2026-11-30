import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { DEFAULT_SEARCH_LIMIT, MAX_SEARCH_LIMIT, MIN_QUERY_LENGTH } from '../search-limits';

export class PlayerSearchQueryDto {
  @ApiProperty({
    description: `At least ${MIN_QUERY_LENGTH} characters, e.g. salah or салах`,
    minLength: MIN_QUERY_LENGTH,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(MIN_QUERY_LENGTH)
  q!: string;

  @ApiPropertyOptional({
    description: `Default ${DEFAULT_SEARCH_LIMIT}, max ${MAX_SEARCH_LIMIT}`,
    minimum: 1,
    maximum: MAX_SEARCH_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_SEARCH_LIMIT)
  limit?: number;
}
