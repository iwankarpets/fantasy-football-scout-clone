import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsOrder, MoreThanOrEqual, Repository } from 'typeorm';
import { ElementType } from '../../database/entities/element-type.entity';
import { Fixture } from '../../database/entities/fixture.entity';
import { Gameweek } from '../../database/entities/gameweek.entity';
import { PlayerGameweekStats } from '../../database/entities/player-gameweek-stats.entity';
import { PlayerSnapshot } from '../../database/entities/player-snapshot.entity';
import { Player } from '../../database/entities/player.entity';
import { Team } from '../../database/entities/team.entity';
import { selectFields } from '../../database/select-fields.util';

const PLAYER_COLUMNS_WITHOUT_RAW = selectFields<Player>(
  'id',
  'code',
  'team',
  'element_type',
  'first_name',
  'second_name',
  'web_name',
  'now_cost',
  'status',
  'chance_of_playing_next_round',
  'news',
  'news_added',
  'selected_by_percent',
  'form',
  'points_per_game',
  'total_points',
  'minutes',
  'starts',
  'goals_scored',
  'assists',
  'clean_sheets',
  'bps',
  'expected_goals',
  'expected_assists',
  'ict_index',
  'defensive_contribution',
  'ep_next',
  'ep_this',
  'cost_change_event',
  'cost_change_start',
  'transfers_in_event',
  'transfers_out_event',
);

const TEAM_COLUMNS_WITHOUT_RAW = selectFields<Team>(
  'id',
  'code',
  'name',
  'short_name',
  'strength_overall_home',
  'strength_overall_away',
  'strength_attack_home',
  'strength_attack_away',
  'strength_defence_home',
  'strength_defence_away',
  'played',
  'win',
  'draw',
  'loss',
  'points',
  'position',
  'form',
  'strength',
);

const GAMEWEEK_COLUMNS_WITHOUT_RAW = selectFields<Gameweek>(
  'id',
  'name',
  'deadline_time',
  'deadline_time_epoch',
  'finished',
  'data_checked',
  'is_previous',
  'is_current',
  'is_next',
  'release_time',
  'average_entry_score',
  'highest_score',
  'top_element',
  'most_selected',
  'most_transferred_in',
  'most_captained',
  'most_vice_captained',
);

const ELEMENT_TYPE_COLUMNS_WITHOUT_RAW = selectFields<ElementType>(
  'id',
  'singular_name',
  'singular_name_short',
  'plural_name',
  'plural_name_short',
  'squad_select',
  'squad_min_play',
  'squad_max_play',
  'element_count',
);

const ORDER_BY_ID: FindOptionsOrder<{ id: number }> = { id: 'ASC' };

@Injectable()
export class InternalReadRepository {
  constructor(
    @InjectRepository(Player) private readonly playersRepository: Repository<Player>,
    @InjectRepository(Team) private readonly teamsRepository: Repository<Team>,
    @InjectRepository(Gameweek) private readonly gameweeksRepository: Repository<Gameweek>,
    @InjectRepository(Fixture) private readonly fixturesRepository: Repository<Fixture>,
    @InjectRepository(PlayerGameweekStats)
    private readonly statsRepository: Repository<PlayerGameweekStats>,
    @InjectRepository(PlayerSnapshot)
    private readonly snapshotsRepository: Repository<PlayerSnapshot>,
    @InjectRepository(ElementType)
    private readonly elementTypesRepository: Repository<ElementType>,
  ) {}

  findPlayers(): Promise<Player[]> {
    return this.playersRepository.find({ select: PLAYER_COLUMNS_WITHOUT_RAW, order: ORDER_BY_ID });
  }

  findTeams(): Promise<Team[]> {
    return this.teamsRepository.find({ select: TEAM_COLUMNS_WITHOUT_RAW, order: ORDER_BY_ID });
  }

  findGameweeks(): Promise<Gameweek[]> {
    return this.gameweeksRepository.find({
      select: GAMEWEEK_COLUMNS_WITHOUT_RAW,
      order: ORDER_BY_ID,
    });
  }

  findFixtures(): Promise<Fixture[]> {
    return this.fixturesRepository.find({ order: ORDER_BY_ID });
  }

  findStats(roundFrom: number, roundTo: number): Promise<PlayerGameweekStats[]> {
    return this.statsRepository.find({
      where: { round: Between(roundFrom, roundTo) },
      order: { round: 'ASC', id: 'ASC' },
    });
  }

  findSnapshotsSince(since: Date): Promise<PlayerSnapshot[]> {
    return this.snapshotsRepository.find({
      where: { captured_at: MoreThanOrEqual(since) },
      order: { player_id: 'ASC', captured_at: 'ASC' },
    });
  }

  findElementTypes(): Promise<ElementType[]> {
    return this.elementTypesRepository.find({
      select: ELEMENT_TYPE_COLUMNS_WITHOUT_RAW,
      order: ORDER_BY_ID,
    });
  }
}
