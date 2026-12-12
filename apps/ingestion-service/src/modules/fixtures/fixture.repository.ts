import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Fixture } from '../../database/entities/fixture.entity';
import { upsertInChunks } from '../../database/upsert.util';

const CONFLICT_COLUMNS = ['id'];

@Injectable()
export class FixturesRepository {
  constructor(
    @InjectRepository(Fixture)
    private readonly defaultRepository: Repository<Fixture>,
  ) {}

  upsertMany(rows: Fixture[], manager?: EntityManager): Promise<number> {
    const repository = manager ? manager.getRepository(Fixture) : this.defaultRepository;
    return upsertInChunks(repository, rows, CONFLICT_COLUMNS);
  }
}
