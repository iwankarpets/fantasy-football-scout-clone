import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { CompareService } from './compare.service';
import { CompareResponseDto } from './compare.types';

@ApiTags('compare')
@ApiSecurity('internal-key')
@Controller('compare')
@UseGuards(InternalApiKeyGuard)
export class CompareController {
  constructor(private readonly service: CompareService) {}

  @Post()
  @ApiOperation({
    summary: 'Compare 2 to 4 players',
    description:
      'Precomputed metrics (latest calculated gameweek), price, status and upcoming ' +
      'fixture difficulty. Players are returned in the requested order.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        player_ids: { type: 'array', items: { type: 'integer' }, example: [328, 427] },
      },
      required: ['player_ids'],
    },
  })
  compare(@Body() body: { player_ids?: unknown }): Promise<CompareResponseDto> {
    return this.service.compare(body?.player_ids);
  }
}
