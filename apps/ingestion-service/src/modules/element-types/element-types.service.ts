import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ApiElementType } from '../../clients/fpl-api/schemas/bootstrap-static.schema';
import { mapElementType } from './element-types.mapper';
import { ElementTypesRepository } from './element-types.repository';

@Injectable()
export class ElementTypesService {
  constructor(private readonly elementTypesRepository: ElementTypesRepository) {}

  upsertFromApi(apiElementTypes: ApiElementType[], manager?: EntityManager): Promise<number> {
    const syncedAt = new Date();
    const rows = apiElementTypes.map((apiElementType) => mapElementType(apiElementType, syncedAt));
    return this.elementTypesRepository.upsertMany(rows, manager);
  }
}
