import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ApiFplFixture } from '../../clients/fpl-api/schemas/fixtures.schema';
import { mapFixture } from './fixture.mapper';
import { FixturesRepository } from './fixture.repository';

@Injectable()
export class FixturesService {
  constructor(private readonly fixturesRepository: FixturesRepository) {}

  upsertFromApi(apiFixtures: ApiFplFixture[], manager?: EntityManager): Promise<number> {
    const syncedAt = new Date();
    const rows = apiFixtures.map((apiFixture) => mapFixture(apiFixture, syncedAt));
    return this.fixturesRepository.upsertMany(rows, manager);
  }
}
