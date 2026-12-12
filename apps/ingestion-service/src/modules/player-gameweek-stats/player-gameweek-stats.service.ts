import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ApiFplElementHistoryItem } from '../../clients/fpl-api/schemas/element-summary.schema';
import { mapPlayerGameweekStats } from './player-gameweek-stats.mapper';
import { PlayerGameweekStatsRepository } from './player-gameweek-stats.repository';

@Injectable()
export class PlayerGameweekStatsService {
  constructor(private readonly statsRepository: PlayerGameweekStatsRepository) {}

  upsertFromApi(
    apiHistoryItems: ApiFplElementHistoryItem[],
    manager?: EntityManager,
  ): Promise<number> {
    const syncedAt = new Date();
    const rows = apiHistoryItems.map((apiItem) => mapPlayerGameweekStats(apiItem, syncedAt));
    return this.statsRepository.upsertMany(rows, manager);
  }
}
