import { Player } from '../../database/entities/player.entity';
import { PlayerChange } from '../../database/entities/player-change.entity';

export type PlayerBaseline = Pick<Player, 'id' | 'now_cost' | 'status' | 'news'>;
export type PlayerChangeRow = Omit<PlayerChange, 'id'>;

interface TrackedField {
  type: PlayerChangeRow['type'];
  read: (player: PlayerBaseline) => PlayerChangeRow['old_value'];
}

const TRACKED_FIELDS: readonly TrackedField[] = [
  { type: 'price', read: (player) => String(player.now_cost) },
  { type: 'status', read: (player) => player.status },
  { type: 'news', read: (player) => player.news },
];

export function detectPlayerChanges(
  previousPlayer: PlayerBaseline | undefined,
  currentPlayer: PlayerBaseline,
  detectedAt: Date,
): PlayerChangeRow[] {
  const isNewPlayer = previousPlayer === undefined;
  if (isNewPlayer) {
    return [];
  }

  return TRACKED_FIELDS.flatMap(({ type, read }) => {
    const oldValue = read(previousPlayer);
    const newValue = read(currentPlayer);

    if (oldValue === newValue) {
      return [];
    }
    return [
      {
        player_id: currentPlayer.id,
        type,
        old_value: oldValue,
        new_value: newValue,
        detected_at: detectedAt,
      },
    ];
  });
}
