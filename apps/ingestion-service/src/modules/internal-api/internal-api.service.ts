import { BadRequestException, Injectable } from '@nestjs/common';
import { ElementType } from '../../database/entities/element-type.entity';
import { Fixture } from '../../database/entities/fixture.entity';
import { Gameweek } from '../../database/entities/gameweek.entity';
import { PlayerGameweekStats } from '../../database/entities/player-gameweek-stats.entity';
import { PlayerSnapshot } from '../../database/entities/player-snapshot.entity';
import { Player } from '../../database/entities/player.entity';
import { Team } from '../../database/entities/team.entity';
import { DEFAULT_SNAPSHOT_DAYS, MAX_ROUND_SPAN, MAX_SNAPSHOT_DAYS } from './internal-api.constants';
import { InternalReadRepository } from './internal-read.repository';

export { DEFAULT_SNAPSHOT_DAYS, MAX_ROUND_SPAN, MAX_SNAPSHOT_DAYS };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const daysAgo = (days: number, now = new Date()): Date =>
  new Date(now.getTime() - days * MS_PER_DAY);

@Injectable()
export class InternalApiService {
  constructor(private readonly readRepository: InternalReadRepository) {}

  players(): Promise<Player[]> {
    return this.readRepository.findPlayers();
  }

  teams(): Promise<Team[]> {
    return this.readRepository.findTeams();
  }

  gameweeks(): Promise<Gameweek[]> {
    return this.readRepository.findGameweeks();
  }

  fixtures(): Promise<Fixture[]> {
    return this.readRepository.findFixtures();
  }

  elementTypes(): Promise<ElementType[]> {
    return this.readRepository.findElementTypes();
  }

  playerStats(roundFrom: number, roundTo: number = roundFrom): Promise<PlayerGameweekStats[]> {
    if (roundTo < roundFrom) {
      throw new BadRequestException('round_to must be >= round_from');
    }
    const roundSpan = roundTo - roundFrom + 1;
    if (roundSpan > MAX_ROUND_SPAN) {
      throw new BadRequestException(`at most ${MAX_ROUND_SPAN} rounds per request`);
    }
    return this.readRepository.findStats(roundFrom, roundTo);
  }

  playerSnapshots(days: number = DEFAULT_SNAPSHOT_DAYS): Promise<PlayerSnapshot[]> {
    return this.readRepository.findSnapshotsSince(daysAgo(days));
  }
}
