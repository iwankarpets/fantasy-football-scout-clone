import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, MoreThan, Repository } from 'typeorm';
import { Gameweek } from '../../database/entities/gameweek.entity';
import { upsertInChunks } from '../../database/upsert.util';

const CONFLICT_COLUMNS = ['id'];

@Injectable()
export class GameweeksRepository {
  constructor(
    @InjectRepository(Gameweek)
    private readonly defaultRepository: Repository<Gameweek>,
  ) {}

  upsertMany(rows: Gameweek[], manager?: EntityManager): Promise<number> {
    return upsertInChunks(this.repositoryFor(manager), rows, CONFLICT_COLUMNS);
  }

  async findCurrentOrNextId(manager?: EntityManager): Promise<number | null> {
    const gameweek = await this.repositoryFor(manager).findOne({
      where: [{ is_current: true }, { is_next: true }],
      order: { is_current: 'DESC', id: 'ASC' },
      select: { id: true },
    });
    return gameweek?.id ?? null;
  }

  findNextDeadline(nowEpochSeconds: number): Promise<Gameweek | null> {
    return this.defaultRepository.findOne({
      where: { deadline_time_epoch: MoreThan(nowEpochSeconds) },
      order: { deadline_time_epoch: 'ASC' },
    });
  }

  async findCompletionStates(manager?: EntityManager): Promise<Map<number, boolean>> {
    const gameweeks = await this.repositoryFor(manager).find({
      select: { id: true, finished: true, data_checked: true },
    });
    return new Map(gameweeks.map((gameweek) => [gameweek.id, isCompleted(gameweek)]));
  }

  private repositoryFor(manager?: EntityManager): Repository<Gameweek> {
    return manager ? manager.getRepository(Gameweek) : this.defaultRepository;
  }
}

const isCompleted = (gameweek: Pick<Gameweek, 'finished' | 'data_checked'>): boolean =>
  gameweek.finished && gameweek.data_checked;
