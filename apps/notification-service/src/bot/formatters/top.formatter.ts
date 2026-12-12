import { PlayerTopResponse, TopMetric } from '../../clients/analytics-api/analytics-api.types';
import { escapeHtml, truncateText } from './text';

const RANK_COLUMN_WIDTH = 2;
const NAME_COLUMN_WIDTH = 12;
const TEAM_COLUMN_WIDTH = 3;
const PRICE_COLUMN_WIDTH = 4;
const VALUE_COLUMN_WIDTH = 6;

const PRICE_TENTHS_PER_MILLION = 10;

const TABLE_HEADER_LABELS = {
  rank: '#',
  player: 'Player',
  team: 'Tm',
  price: 'Cost',
  value: 'Value',
} as const;

const NO_DATA_MESSAGE = 'No data yet, please try again later.';
const LEGEND = '! doubtful, X will not play';

export const METRIC_LABELS: Record<TopMetric, string> = {
  score: 'rating',
  form_3: 'form over 3 matches',
  form_5: 'form over 5 matches',
  avg_minutes_5: 'average minutes (5 matches)',
  minutes_reliability: 'minutes reliability',
  points_per_million: 'points per million',
  xgi_per90_5: 'xGI per 90 (5 matches)',
  ownership_trend: 'ownership trend',
};

/** a: available, d: doubtful, i / s / u: will not play. */
const PLAYER_STATUS_MARK: Record<string, string> = { a: ' ', d: '!', i: 'X', s: 'X', u: 'X' };
const UNKNOWN_STATUS_MARK = ' ';

function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function formatMetricValue(metric: TopMetric, value: number): string {
  if (metric === 'minutes_reliability') {
    return formatPercent(value);
  }
  if (metric === 'ownership_trend') {
    return `${value > 0 ? '+' : ''}${formatPercent(value)}`;
  }
  return value.toFixed(2);
}

function formatTableHeader(): string {
  return [
    TABLE_HEADER_LABELS.rank.padStart(RANK_COLUMN_WIDTH),
    TABLE_HEADER_LABELS.player.padEnd(NAME_COLUMN_WIDTH),
    TABLE_HEADER_LABELS.team.padEnd(TEAM_COLUMN_WIDTH),
    TABLE_HEADER_LABELS.price.padStart(PRICE_COLUMN_WIDTH),
    TABLE_HEADER_LABELS.value.padStart(VALUE_COLUMN_WIDTH),
  ].join(' ');
}

function formatTableRow(
  topItem: PlayerTopResponse['items'][number],
  index: number,
  metric: TopMetric,
): string {
  const statusMark = PLAYER_STATUS_MARK[topItem.status] ?? UNKNOWN_STATUS_MARK;
  const priceInMillions = (topItem.now_cost / PRICE_TENTHS_PER_MILLION).toFixed(1);
  const formattedValue = formatMetricValue(metric, topItem.value);

  return [
    String(index + 1).padStart(RANK_COLUMN_WIDTH),
    truncateText(topItem.web_name, NAME_COLUMN_WIDTH).padEnd(NAME_COLUMN_WIDTH),
    topItem.team_short_name.padEnd(TEAM_COLUMN_WIDTH),
    priceInMillions.padStart(PRICE_COLUMN_WIDTH),
    formattedValue.padStart(VALUE_COLUMN_WIDTH) + statusMark,
  ].join(' ');
}

export function formatTop(topResponse: PlayerTopResponse): string {
  const { gameweek, items, metric, position } = topResponse;

  if (gameweek === null || items.length === 0) {
    return NO_DATA_MESSAGE;
  }

  const tableRows = [
    formatTableHeader(),
    ...items.map((topItem, index) => formatTableRow(topItem, index, metric)),
  ];

  const positionText = position ? ` ${position}` : '';
  const title = `Top${positionText}: ${METRIC_LABELS[metric]}, after gameweek ${gameweek}`;

  return (
    `<b>${escapeHtml(title)}</b>\n` +
    `<pre>${escapeHtml(tableRows.join('\n'))}</pre>\n` +
    escapeHtml(LEGEND)
  );
}
