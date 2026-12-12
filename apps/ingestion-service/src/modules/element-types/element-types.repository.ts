import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { ElementType } from '../../database/entities/element-type.entity';
import { upsertInChunks } from '../../database/upsert.util';

const CONFLICT_COLUMNS = ['id'];

@Injectable()
export class ElementTypesRepository {
  constructor(
    @InjectRepository(ElementType)
    private readonly defaultRepository: Repository<ElementType>,
  ) {}

  upsertMany(rows: ElementType[], manager?: EntityManager): Promise<number> {
    const repository = manager ? manager.getRepository(ElementType) : this.defaultRepository;
    return upsertInChunks(repository, rows, CONFLICT_COLUMNS);
  }
}
