import { PlayerSearchItem } from '../../clients/analytics-api/analytics-api.types';

const PRICE_TENTHS_PER_MILLION = 10;

const STATUS_DOUBTFUL = 'd';
const STATUSES_NOT_PLAYING = ['i', 's', 'u'];

const DOUBTFUL_SUFFIX = ' ⚠';
const NOT_PLAYING_SUFFIX = ' ✖';

function formatStatusSuffix(status: string): string {
  if (status === STATUS_DOUBTFUL) {
    return DOUBTFUL_SUFFIX;
  }
  if (STATUSES_NOT_PLAYING.includes(status)) {
    return NOT_PLAYING_SUFFIX;
  }
  return '';
}

export function formatPlayerLabel(player: PlayerSearchItem): string {
  const priceInMillions = (player.now_cost / PRICE_TENTHS_PER_MILLION).toFixed(1);
  const statusSuffix = formatStatusSuffix(player.status);
  return `${player.web_name} · ${player.team_short_name} ${player.position} ${priceInMillions}${statusSuffix}`;
}
