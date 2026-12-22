import { IsOptional, IsString, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class PlayerInjuriesQueryDto {
  @ApiPropertyOptional({
    description: 'Comma-separated player IDs',
    example: '1,2,3',
    type: String,
  })
  @IsOptional()
  @IsString()
  @Matches(/^(\d+(,\d+)*)?$/)
  ids: string = '';

  @ApiPropertyOptional({
    description: 'Minimum player ownership percentage',
    example: '10',
    type: String,
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d+)?$/)
  min_ownership?: string;
}
