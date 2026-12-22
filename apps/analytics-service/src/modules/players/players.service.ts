import { BadRequestException, Injectable } from '@nestjs/common';
import { PlayerSearchItemDto } from './dto/player-search-item.dto';
import { PlayersRepository } from './players.repository';
import { DEFAULT_SEARCH_LIMIT, MIN_QUERY_LENGTH } from './search-limits';
import {
  DEFAULT_TOP_LIMIT,
  INJURY_MIN_OWNERSHIP_DEFAULT,
  PlayerInjuryItemDto,
  PlayerTopResponseDto,
  Position,
  TopMetric,
} from './top-metrics';
import { transliterate } from './transliterate';

const DEFAULT_TOP_METRIC: TopMetric = 'score';

const normalizeSearchTerm = (query: string): string =>
  transliterate(query.trim().replace(/\s+/g, ' '));

@Injectable()
export class PlayersService {
  constructor(private readonly playerRepository: PlayersRepository) {}

  search(query: string, limit: number = DEFAULT_SEARCH_LIMIT): Promise<PlayerSearchItemDto[]> {
    const term = normalizeSearchTerm(query);
    if (term.length < MIN_QUERY_LENGTH) {
      throw new BadRequestException(`q must be at least ${MIN_QUERY_LENGTH} characters`);
    }
    return this.playerRepository.search(term, limit);
  }

  async top(
    metric: TopMetric = DEFAULT_TOP_METRIC,
    position?: Position,
    limit: number = DEFAULT_TOP_LIMIT,
    gameweek?: number,
  ): Promise<PlayerTopResponseDto> {
    const resolvedGameweek = gameweek ?? (await this.playerRepository.latestGameweek());
    const response = {
      gameweek: resolvedGameweek,
      metric,
      position: position ?? null,
    };

    if (!resolvedGameweek) {
      return { ...response, items: [] };
    }

    const items = await this.playerRepository.top(metric, position, limit, resolvedGameweek);
    return { ...response, items };
  }

  getPlayersByIds(ids: number[]): Promise<PlayerSearchItemDto[]> {
    return this.playerRepository.findByIds(ids);
  }

  injuries(
    ids: number[],
    minOwnership = INJURY_MIN_OWNERSHIP_DEFAULT,
  ): Promise<PlayerInjuryItemDto[]> {
    return this.playerRepository.findInjuryNews(ids, minOwnership);
  }
}
