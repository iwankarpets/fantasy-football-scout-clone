import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { PlayerSnapshot } from '../../database/entities/player-snapshot.entity';
import { splitIntoChunks } from '../../utils/chunks';
import { PlayerSnapshotRow } from './player-snapshots.mapper';

const INSERT_CHUNK_SIZE = 500;

@Injectable()
export class PlayerSnapshotsRepository {
  constructor(
    @InjectRepository(PlayerSnapshot)
    private readonly defaultRepository: Repository<PlayerSnapshot>,
  ) {}

  async existsForDay(start: Date, end: Date): Promise<boolean> {
    const count = await this.defaultRepository
      .createQueryBuilder('snapshot')
      .where('snapshot.captured_at >= :start AND snapshot.captured_at < :end', { start, end })
      .getCount();
    return count > 0;
  }

  async deleteForDay(start: Date, end: Date, manager?: EntityManager): Promise<void> {
    await this.repositoryFor(manager)
      .createQueryBuilder()
      .delete()
      .where('captured_at >= :start AND captured_at < :end', { start, end })
      .execute();
  }

  async insertMany(rows: PlayerSnapshotRow[], manager?: EntityManager): Promise<number> {
    const repository = this.repositoryFor(manager);

    for (const chunk of splitIntoChunks(rows, INSERT_CHUNK_SIZE)) {
      await repository.insert(chunk);
    }
    return rows.length;
  }

  private repositoryFor(manager?: EntityManager): Repository<PlayerSnapshot> {
    return manager ? manager.getRepository(PlayerSnapshot) : this.defaultRepository;
  }
}
