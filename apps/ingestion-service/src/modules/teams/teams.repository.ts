import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Team } from '../../database/entities/team.entity';
import { upsertInChunks } from '../../database/upsert.util';

const CONFLICT_COLUMNS = ['id'];

@Injectable()
export class TeamsRepository {
  constructor(
    @InjectRepository(Team)
    private readonly defaultRepository: Repository<Team>,
  ) {}

  upsertMany(rows: Team[], manager?: EntityManager): Promise<number> {
    const repository = manager ? manager.getRepository(Team) : this.defaultRepository;
    return upsertInChunks(repository, rows, CONFLICT_COLUMNS);
  }
}
