import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOptionsSelect, Repository } from 'typeorm';
import { Player } from '../../database/entities/player.entity';
import { upsertInChunks } from '../../database/upsert.util';
import { PlayerBaseline } from '../changes/player-changes.detector';
import { PlayerSnapshotSource } from '../snapshots/player-snapshots.mapper';
import { PlayerSearchResult } from './player.interfaces';

const CONFLICT_COLUMNS = ['id'];

const BASELINE_COLUMNS: FindOptionsSelect<Player> = {
  id: true,
  now_cost: true,
  status: true,
  news: true,
};

const SNAPSHOT_COLUMNS: FindOptionsSelect<Player> = {
  id: true,
  now_cost: true,
  status: true,
  chance_of_playing_next_round: true,
  selected_by_percent: true,
};

const FIND_IDS_WITH_NEW_MATCHES_SQL = `
  SELECT DISTINCT p.id
    FROM players p
    JOIN fixtures f
      ON f.finished AND f.finished_provisional
     AND f.kickoff_time > now() - make_interval(days => $1::int)
     AND (f.team_h = p.team OR f.team_a = p.team)
    LEFT JOIN player_gameweek_stats s
      ON s.element = p.id AND s.fixture = f.id
   WHERE s.id IS NULL
   ORDER BY p.id`;

const SEARCH_PLAYERS_SQL = `
  SELECT p.id,
         p.web_name,
         t.short_name AS team,
         et.singular_name_short AS position,
         p.status,
         p.now_cost
    FROM players p
    JOIN teams t ON t.id = p.team
    JOIN element_types et ON et.id = p.element_type
   WHERE p.web_name ILIKE $1
      OR (p.first_name || ' ' || p.second_name) ILIKE $1
   ORDER BY (lower(p.web_name) = lower($2)) DESC,
            (p.web_name ILIKE $3) DESC,
            p.total_points DESC,
            p.id
   LIMIT $4`;

const escapeLikePattern = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

@Injectable()
export class PlayersRepository {
  constructor(
    @InjectRepository(Player)
    private readonly defaultRepository: Repository<Player>,
  ) {}

  upsertMany(rows: Player[], manager?: EntityManager): Promise<number> {
    return upsertInChunks(this.repositoryFor(manager), rows, CONFLICT_COLUMNS);
  }

  async findAllIds(): Promise<number[]> {
    const players = await this.defaultRepository.find({
      select: { id: true },
      order: { id: 'ASC' },
    });
    return players.map((player) => player.id);
  }

  async findBaselines(manager?: EntityManager): Promise<Map<number, PlayerBaseline>> {
    const players = await this.repositoryFor(manager).find({ select: BASELINE_COLUMNS });
    return new Map(players.map((player) => [player.id, player]));
  }

  findForSnapshot(): Promise<PlayerSnapshotSource[]> {
    return this.defaultRepository.find({ select: SNAPSHOT_COLUMNS, order: { id: 'ASC' } });
  }

  async findIdsWithNewMatches(days: number): Promise<number[]> {
    const rows: { id: number }[] = await this.defaultRepository.query(
      FIND_IDS_WITH_NEW_MATCHES_SQL,
      [days],
    );
    return rows.map((row) => row.id);
  }

  search(query: string, limit: number): Promise<PlayerSearchResult[]> {
    const escapedQuery = escapeLikePattern(query);
    const containsPattern = `%${escapedQuery}%`;
    const prefixPattern = `${escapedQuery}%`;

    return this.defaultRepository.query(SEARCH_PLAYERS_SQL, [
      containsPattern,
      query,
      prefixPattern,
      limit,
    ]);
  }

  private repositoryFor(manager?: EntityManager): Repository<Player> {
    return manager ? manager.getRepository(Player) : this.defaultRepository;
  }
}
