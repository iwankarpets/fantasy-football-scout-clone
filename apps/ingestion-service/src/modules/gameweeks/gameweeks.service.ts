import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { GameweekFinishedV1 } from '@app/contracts';
import { ApiGameweek } from '../../clients/fpl-api/schemas/bootstrap-static.schema';
import { Gameweek } from '../../database/entities/gameweek.entity';
import { OutboxService } from '../../events/outbox/outbox.service';
import { mapGameweek } from './gameweeks.mapper';
import { GameweeksRepository } from './gameweeks.repository';

const MS_PER_SECOND = 1000;

const isCompleted = (gameweek: Pick<Gameweek, 'finished' | 'data_checked'>): boolean =>
  gameweek.finished && gameweek.data_checked;

const gameweekFinishedDedupKey = (gameweekId: number): string => `gameweek.finished:${gameweekId}`;

export function findNewlyCompletedGameweekIds(
  rows: readonly Gameweek[],
  previousCompletionStates: ReadonlyMap<number, boolean>,
): number[] {
  return rows
    .filter((row) => previousCompletionStates.get(row.id) === false && isCompleted(row))
    .map((row) => row.id);
}

@Injectable()
export class GameweeksService {
  constructor(
    private readonly gameweeksRepository: GameweeksRepository,
    private readonly outboxService: OutboxService,
  ) {}

  async upsertFromApi(
    apiGameweeks: ApiGameweek[],
    manager: EntityManager,
    correlationId?: string,
  ): Promise<number> {
    const syncedAt = new Date();
    const rows = apiGameweeks.map((apiGameweek) => mapGameweek(apiGameweek, syncedAt));

    const previousCompletionStates = await this.gameweeksRepository.findCompletionStates(manager);
    const upsertedCount = await this.gameweeksRepository.upsertMany(rows, manager);

    for (const gameweekId of findNewlyCompletedGameweekIds(rows, previousCompletionStates)) {
      await this.outboxService.add(GameweekFinishedV1, { gameweek_number: gameweekId }, manager, {
        correlationId,
        dedupKey: gameweekFinishedDedupKey(gameweekId),
      });
    }

    return upsertedCount;
  }

  currentOrNextNumber(manager?: EntityManager): Promise<number | null> {
    return this.gameweeksRepository.findCurrentOrNextId(manager);
  }

  nextDeadline(now = new Date()): Promise<Gameweek | null> {
    return this.gameweeksRepository.findNextDeadline(Math.floor(now.getTime() / MS_PER_SECOND));
  }
}
