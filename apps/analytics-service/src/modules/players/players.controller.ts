import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { PlayerSearchItemDto } from './dto/player-search-item.dto';
import { PlayerSearchQueryDto } from './dto/player-search-query.dto';
import { PlayerTopQueryDto } from './dto/player-top-query.dto';
import { PlayerTopResponseDto } from './top-metrics';
import { PlayersByIdsQueryDto } from './dto/players-by-ids-query.dto';
import { PlayersService } from './players.service';

@ApiTags('players')
@ApiSecurity('internal-key')
@Controller('players')
@UseGuards(InternalApiKeyGuard)
export class PlayersController {
  constructor(private readonly service: PlayersService) {}

  @Get('search')
  @ApiOperation({
    summary: 'Search players by name',
    description:
      'Fuzzy search by web name, first and second name. Accepts Latin and Cyrillic ' +
      '(Cyrillic is transliterated). Best matches first, ties broken by total points.',
  })
  search(@Query() query: PlayerSearchQueryDto): Promise<PlayerSearchItemDto[]> {
    return this.service.search(query.q, query.limit);
  }

  @Get('top')
  @ApiOperation({ summary: 'Top players by metric and position' })
  top(@Query() query: PlayerTopQueryDto): Promise<PlayerTopResponseDto> {
    return this.service.top(query.metric, query.position, query.limit, query.gameweek);
  }

  @Get('by-ids')
  @ApiOperation({ summary: 'Players by ids, in the requested order' })
  byIds(@Query() query: PlayersByIdsQueryDto): Promise<PlayerSearchItemDto[]> {
    return this.service.getPlayersByIds(query.ids);
  }
}
