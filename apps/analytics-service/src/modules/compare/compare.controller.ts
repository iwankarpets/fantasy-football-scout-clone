import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { CompareService } from './compare.service';
import { CompareResponseDto } from './compare.types';
import { CompareRequestDto } from './dto/compare-request.dto';

@ApiTags('compare')
@ApiSecurity('internal-key')
@Controller('compare')
@UseGuards(InternalApiKeyGuard)
export class CompareController {
  constructor(private readonly compareService: CompareService) {}

  @Post()
  @ApiOperation({
    summary: 'Compare 2 to 4 players',
    description:
      'Precomputed metrics (latest calculated gameweek), price, status and upcoming ' +
      'fixture difficulty. Players are returned in the requested order.',
  })
  compare(@Body() body: CompareRequestDto): Promise<CompareResponseDto> {
    return this.compareService.compare(body.player_ids);
  }
}
