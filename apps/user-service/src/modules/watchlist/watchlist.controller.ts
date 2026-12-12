import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { WatchlistService } from './watchlist.service';

const userIdPipe = new ParseUUIDPipe();
const playerIdPipe = new ParseIntPipe();

@ApiTags('watchlist')
@ApiSecurity('internal-key')
@Controller('internal/users/:userId/watchlist')
@UseGuards(InternalApiKeyGuard)
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Get()
  @ApiOperation({ summary: 'Watched players of a user' })
  list(@Param('userId', userIdPipe) userId: string) {
    return this.watchlistService.list(userId);
  }

  @Put(':playerId')
  @ApiOperation({ summary: 'Start watching a player (idempotent)' })
  add(
    @Param('userId', userIdPipe) userId: string,
    @Param('playerId', playerIdPipe) playerId: number,
  ) {
    return this.watchlistService.add(userId, playerId);
  }

  @Delete(':playerId')
  @ApiOperation({ summary: 'Stop watching a player (idempotent)' })
  remove(
    @Param('userId', userIdPipe) userId: string,
    @Param('playerId', playerIdPipe) playerId: number,
  ) {
    return this.watchlistService.remove(userId, playerId);
  }
}
