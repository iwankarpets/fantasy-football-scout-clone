import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { PlayerGameweekStats } from '../../database/entities/player-gameweek-stats.entity';
import { upsertInChunks } from '../../database/upsert.util';
import { PlayerGameweekStatsRow } from './player-gameweek-stats.mapper';

const PLAYER_FIXTURE_CONFLICT_COLUMNS = ['element', 'fixture'];

@Injectable()
export class PlayerGameweekStatsRepository {
  constructor(
    @InjectRepository(PlayerGameweekStats)
    private readonly defaultRepository: Repository<PlayerGameweekStats>,
  ) {}

  upsertMany(rows: PlayerGameweekStatsRow[], manager?: EntityManager): Promise<number> {
    const repository = manager
      ? manager.getRepository(PlayerGameweekStats)
      : this.defaultRepository;
    return upsertInChunks(
      repository,
      rows as PlayerGameweekStats[],
      PLAYER_FIXTURE_CONFLICT_COLUMNS,
    );
  }
}
