import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { User } from '../../database/entities/user.entity';
import { Watchlist } from '../../database/entities/watchlist.entity';

const hasReturnedRows = (rawResult: unknown): boolean =>
  Array.isArray(rawResult) && rawResult.length > 0;

@Injectable()
export class WatchlistRepository {
  constructor(
    @InjectRepository(Watchlist)
    private readonly defaultRepository: Repository<Watchlist>,
  ) {}

  list(userId: string): Promise<Watchlist[]> {
    return this.defaultRepository.find({
      where: { user_id: userId },
      order: { added_at: 'ASC' },
    });
  }

  async add(userId: string, playerId: number, manager: EntityManager): Promise<boolean> {
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(Watchlist)
      .values({ user_id: userId, player_id: playerId })
      .orIgnore()
      .returning('player_id')
      .execute();
    return hasReturnedRows(result.raw);
  }

  async remove(userId: string, playerId: number, manager: EntityManager): Promise<boolean> {
    const result = await manager
      .getRepository(Watchlist)
      .delete({ user_id: userId, player_id: playerId });
    return (result.affected ?? 0) > 0;
  }

  userExists(userId: string, manager?: EntityManager): Promise<boolean> {
    const executor = manager ?? this.defaultRepository.manager;
    return executor.exists(User, { where: { id: userId } });
  }
}
