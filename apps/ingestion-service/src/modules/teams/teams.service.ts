import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ApiTeam } from '../../clients/fpl-api/schemas/bootstrap-static.schema';
import { mapTeam } from './teams.mapper';
import { TeamsRepository } from './teams.repository';

@Injectable()
export class TeamsService {
  constructor(private readonly teamsRepository: TeamsRepository) {}

  upsertFromApi(apiTeams: ApiTeam[], manager?: EntityManager): Promise<number> {
    const syncedAt = new Date();
    const rows = apiTeams.map((apiTeam) => mapTeam(apiTeam, syncedAt));
    return this.teamsRepository.upsertMany(rows, manager);
  }
}
