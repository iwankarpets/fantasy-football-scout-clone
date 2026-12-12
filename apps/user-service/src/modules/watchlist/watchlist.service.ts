import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { z } from 'zod';
import { UserWatchlistChangedV1 } from '@app/contracts';
import { OutboxService } from '../../events/outbox/outbox.service';
import { WatchlistRepository } from './watchlist.repository';

type WatchlistAction = z.input<(typeof UserWatchlistChangedV1)['dataSchema']>['action'];

export interface WatchlistEntry {
  player_id: number;
  added_at: Date;
}

export interface WatchlistChangeResult {
  changed: boolean;
}

@Injectable()
export class WatchlistService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly watchlistRepository: WatchlistRepository,
    private readonly outboxService: OutboxService,
  ) {}

  async list(userId: string): Promise<WatchlistEntry[]> {
    await this.assertUserExists(userId);
    const rows = await this.watchlistRepository.list(userId);
    return rows.map((row) => ({ player_id: row.player_id, added_at: row.added_at }));
  }

  add(userId: string, playerId: number): Promise<WatchlistChangeResult> {
    return this.applyChange(userId, playerId, 'added', (manager) =>
      this.watchlistRepository.add(userId, playerId, manager),
    );
  }

  remove(userId: string, playerId: number): Promise<WatchlistChangeResult> {
    return this.applyChange(userId, playerId, 'removed', (manager) =>
      this.watchlistRepository.remove(userId, playerId, manager),
    );
  }

  private applyChange(
    userId: string,
    playerId: number,
    action: WatchlistAction,
    mutate: (manager: EntityManager) => Promise<boolean>,
  ): Promise<WatchlistChangeResult> {
    return this.dataSource.transaction(async (manager) => {
      await this.assertUserExists(userId, manager);

      const changed = await mutate(manager);
      if (changed) {
        await this.announceChange(userId, playerId, action, manager);
      }
      return { changed };
    });
  }

  private async announceChange(
    userId: string,
    playerId: number,
    action: WatchlistAction,
    manager: EntityManager,
  ): Promise<void> {
    await this.outboxService.add(
      UserWatchlistChangedV1,
      { user_id: userId, player_id: playerId, action },
      manager,
      { correlationId: randomUUID() },
    );
  }

  private async assertUserExists(userId: string, manager?: EntityManager): Promise<void> {
    const exists = await this.watchlistRepository.userExists(userId, manager);
    if (!exists) {
      throw new NotFoundException('User not found');
    }
  }
}
