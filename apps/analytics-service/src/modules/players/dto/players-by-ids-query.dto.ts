import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsInt, Min } from 'class-validator';

export const MAX_IDS_PER_REQUEST = 100;

export class PlayersByIdsQueryDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',').map(Number) : value))
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_IDS_PER_REQUEST)
  @IsInt({ each: true })
  @Min(1, { each: true })
  ids!: number[];
}
