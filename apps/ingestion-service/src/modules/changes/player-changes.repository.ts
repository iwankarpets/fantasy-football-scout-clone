import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, QueryDeepPartialEntity, Repository } from 'typeorm';
import { PlayerChange } from '../../database/entities/player-change.entity';
import { PlayerChangeRow } from './player-changes.detector';

const INSERT_CHUNK_SIZE = 500;

function splitIntoChunks<T>(items: readonly T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += chunkSize) {
    chunks.push(items.slice(start, start + chunkSize));
  }
  return chunks;
}

@Injectable()
export class PlayerChangesRepository {
  constructor(
    @InjectRepository(PlayerChange)
    private readonly defaultRepository: Repository<PlayerChange>,
  ) {}

  async insertMany(rows: PlayerChangeRow[], manager?: EntityManager): Promise<number> {
    const repository = manager ? manager.getRepository(PlayerChange) : this.defaultRepository;

    for (const chunk of splitIntoChunks(rows, INSERT_CHUNK_SIZE)) {
      await repository.insert(chunk);
    }
    return rows.length;
  }
}
