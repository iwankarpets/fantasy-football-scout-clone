import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { PlayerPriceChangedV1 } from '@app/contracts/events/player-price-changed.v1';
import {
  PlayerStatus,
  PlayerStatusChangedV1,
} from '@app/contracts/events/player-status-changed.v1';
import { ApiPlayer } from '../../clients/fpl-api/schemas/bootstrap-static.schema';
import { OutboxService } from '../../events/outbox/outbox.service';
import {
  detectPlayerChanges,
  PlayerBaseline,
  PlayerChangeRow,
} from '../changes/player-changes.detector';
import { PlayerChangesService } from '../changes/player-changes.service';
import { PlayerSnapshotSource } from '../snapshots/player-snapshots.mapper';
import { DEFAULT_NEW_MATCHES_DAYS } from './players.constants';
import { mapPlayer } from './players.mapper';
import { PlayersRepository } from './players.repository';
import { PlayerSearchResult } from './player.interfaces';

type PlayerRow = ReturnType<typeof mapPlayer>;
type StatusChangeType = Exclude<PlayerChangeRow['type'], 'price'>;

function groupChangesByPlayer(changes: readonly PlayerChangeRow[]): Map<number, PlayerChangeRow[]> {
  const changesByPlayerId = new Map<number, PlayerChangeRow[]>();
  for (const change of changes) {
    const playerChanges = changesByPlayerId.get(change.player_id) ?? [];
    playerChanges.push(change);
    changesByPlayerId.set(change.player_id, playerChanges);
  }
  return changesByPlayerId;
}

const hasPriceChange = (changes: readonly PlayerChangeRow[]): boolean =>
  changes.some((change) => change.type === 'price');

const toStatusChangeTypes = (changes: readonly PlayerChangeRow[]): StatusChangeType[] =>
  changes.map((change) => change.type).filter((type): type is StatusChangeType => type !== 'price');

const buildPriceChangedData = (previous: PlayerBaseline, current: PlayerRow) => ({
  player_id: current.id,
  old_price: previous.now_cost,
  new_price: current.now_cost,
});

const buildStatusChangedData = (
  previous: PlayerBaseline,
  current: PlayerRow,
  changedFields: StatusChangeType[],
) => ({
  player_id: current.id,
  old_status: previous.status as PlayerStatus,
  new_status: current.status as PlayerStatus,
  chance_next_round: current.chance_of_playing_next_round ?? null,
  news: current.news ?? '',
  news_added_at: current.news_added ? current.news_added.toISOString() : null,
  changed: changedFields,
});

@Injectable()
export class PlayersService {
  private readonly logger = new Logger(PlayersService.name);

  constructor(
    private readonly playersRepository: PlayersRepository,
    private readonly playerChangesService: PlayerChangesService,
    private readonly outboxService: OutboxService,
  ) {}

  async upsertFromApi(
    apiPlayers: ApiPlayer[],
    manager: EntityManager,
    correlationId?: string,
  ): Promise<number> {
    const syncedAt = new Date();
    const rows = apiPlayers.map((apiPlayer) => mapPlayer(apiPlayer, syncedAt));

    const baselinesById = await this.playersRepository.findBaselines(manager);
    const changes = rows.flatMap((row) =>
      detectPlayerChanges(baselinesById.get(row.id), row, syncedAt),
    );

    const upsertedCount = await this.playersRepository.upsertMany(rows, manager);

    if (changes.length > 0) {
      await this.playerChangesService.record(changes, manager);
      await this.publishChangeEvents({
        changes,
        baselinesById,
        currentRows: rows,
        manager,
        correlationId,
      });
    }

    return upsertedCount;
  }

  getAllIds(): Promise<number[]> {
    return this.playersRepository.findAllIds();
  }

  getForSnapshot(): Promise<PlayerSnapshotSource[]> {
    return this.playersRepository.findForSnapshot();
  }

  getIdsWithNewMatches(days: number = DEFAULT_NEW_MATCHES_DAYS): Promise<number[]> {
    return this.playersRepository.findIdsWithNewMatches(days);
  }

  search(query: string, limit: number): Promise<PlayerSearchResult[]> {
    return this.playersRepository.search(query, limit);
  }

  private async publishChangeEvents(params: {
    changes: readonly PlayerChangeRow[];
    baselinesById: ReadonlyMap<number, PlayerBaseline>;
    currentRows: readonly PlayerRow[];
    manager: EntityManager;
    correlationId?: string;
  }): Promise<void> {
    const { changes, baselinesById, currentRows, manager, correlationId } = params;
    const currentById = new Map(currentRows.map((row) => [row.id, row]));
    const changesByPlayerId = groupChangesByPlayer(changes);

    for (const [playerId, playerChanges] of changesByPlayerId) {
      const previous = baselinesById.get(playerId);
      const current = currentById.get(playerId);
      if (!previous || !current) {
        continue;
      }

      if (hasPriceChange(playerChanges)) {
        await this.outboxService.add(
          PlayerPriceChangedV1,
          buildPriceChangedData(previous, current),
          manager,
          { correlationId },
        );
      }

      const changedFields = toStatusChangeTypes(playerChanges);
      if (changedFields.length > 0) {
        await this.outboxService.add(
          PlayerStatusChangedV1,
          buildStatusChangedData(previous, current, changedFields),
          manager,
          { correlationId },
        );
      }
    }

    this.logger.log(
      `Player changes: ${changes.length}, players affected: ${changesByPlayerId.size}`,
    );
  }
}
