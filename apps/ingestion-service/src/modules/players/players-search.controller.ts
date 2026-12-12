import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../admin/internal-key.guard';
import { PlayersSearchQueryDto } from './dto/players-search-query.dto';
import { DEFAULT_SEARCH_LIMIT } from './players.constants';
import { PlayersService } from './players.service';

@ApiTags('internal')
@ApiSecurity('internal-key')
@Controller('internal/players')
@UseGuards(InternalApiKeyGuard)
export class PlayersSearchController {
  constructor(private readonly playersService: PlayersService) {}

  @Get('search')
  @ApiOperation({ summary: 'Search players by name (for the bot: /watch)' })
  @ApiResponse({
    status: 200,
    description: 'Array of { id, web_name, team, position, status, now_cost }',
  })
  @ApiResponse({ status: 400, description: 'q is too short or limit is out of range' })
  @ApiResponse({ status: 403, description: 'ACCESS_DENIED: invalid or missing x-internal-key' })
  search(@Query() query: PlayersSearchQueryDto) {
    return this.playersService.search(query.q, query.limit ?? DEFAULT_SEARCH_LIMIT);
  }
}
