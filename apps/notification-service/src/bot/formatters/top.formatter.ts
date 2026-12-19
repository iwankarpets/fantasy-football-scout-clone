import { PlayerTopResponse, TopMetric } from '../../clients/analytics-api/analytics-api.types';
import { escapeHtml, truncateText } from './text';

type TopItem = PlayerTopResponse['items'][number];

const NAME_COLUMN_WIDTH = 10;
const RANK_COLUMN_WIDTH = 2;
const TEAM_COLUMN_WIDTH = 3;
const PRICE_COLUMN_WIDTH = 4;
const FORM_COLUMN_WIDTH = 4;
const XGI_COLUMN_WIDTH = 4;
const VALUE_COLUMN_WIDTH = 5;

const PRICE_TENTHS_PER_MILLION = 10;
const DOUBTFUL_CHANCE_THRESHOLD = 75;
const EMPTY_CELL = '-';

const NO_DATA_MESSAGE = 'No data yet, please try again later.';
const LEGEND = '! doubtful (<75%), X will not play\nFm = form (5 GW), xGI = xG+xA per 90 (5 GW)';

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

function formatOptional(value: number | null | undefined, digits: number): string {
  return value === null || value === undefined ? EMPTY_CELL : value.toFixed(digits);
}

/** Статус из FPL плюс «!» для игроков с шансом сыграть ниже порога. */
function getStatusMark(item: TopItem): string {
  const mark = PLAYER_STATUS_MARK[item.status] ?? UNKNOWN_STATUS_MARK;
  const isRiskyByChance =
    item.chance_next_round !== null &&
    item.chance_next_round !== undefined &&
    item.chance_next_round < DOUBTFUL_CHANCE_THRESHOLD;
  return mark === ' ' && isRiskyByChance ? '!' : mark;
}

interface Column {
  label: string;
  width: number;
  align: 'left' | 'right';
  /** Колонку не показываем, если она дублирует выбранную метрику. */
  hiddenForMetric?: TopMetric;
  cell: (item: TopItem, index: number, metric: TopMetric) => string;
}

const COLUMNS: Column[] = [
  {
    label: '#',
    width: RANK_COLUMN_WIDTH,
    align: 'right',
    cell: (_item, index) => String(index + 1),
  },
  {
    label: 'Player',
    width: NAME_COLUMN_WIDTH,
    align: 'left',
    cell: (item) => truncateText(item.web_name, NAME_COLUMN_WIDTH),
  },
  {
    label: 'Tm',
    width: TEAM_COLUMN_WIDTH,
    align: 'left',
    cell: (item) => item.team_short_name,
  },
  {
    label: 'Cost',
    width: PRICE_COLUMN_WIDTH,
    align: 'right',
    cell: (item) => (item.now_cost / PRICE_TENTHS_PER_MILLION).toFixed(1),
  },
  {
    label: 'Fm',
    width: FORM_COLUMN_WIDTH,
    align: 'right',
    hiddenForMetric: 'form_5',
    cell: (item) => formatOptional(item.form_5, 1),
  },
  {
    label: 'xGI',
    width: XGI_COLUMN_WIDTH,
    align: 'right',
    hiddenForMetric: 'xgi_per90_5',
    cell: (item) => formatOptional(item.xgi_per90_5, 2),
  },
];

const pad = (text: string, column: Column): string =>
  column.align === 'left' ? text.padEnd(column.width) : text.padStart(column.width);

function formatTableHeader(columns: Column[]): string {
  const cells = columns.map((column) => pad(column.label, column));
  return [...cells, 'Value'.padStart(VALUE_COLUMN_WIDTH)].join(' ');
}

function formatTableRow(
  columns: Column[],
  item: TopItem,
  index: number,
  metric: TopMetric,
): string {
  const cells = columns.map((column) => pad(column.cell(item, index, metric), column));
  const value = formatMetricValue(metric, item.value).padStart(VALUE_COLUMN_WIDTH);
  return [...cells, value].join(' ') + getStatusMark(item);
}

export function formatTop(topResponse: PlayerTopResponse): string {
  const { gameweek, items, metric, position } = topResponse;

  if (gameweek === null || items.length === 0) {
    return NO_DATA_MESSAGE;
  }

  const columns = COLUMNS.filter((column) => column.hiddenForMetric !== metric);
  const tableRows = [
    formatTableHeader(columns),
    ...items.map((item, index) => formatTableRow(columns, item, index, metric)),
  ];

  const positionText = position ? ` ${position}` : '';
  const title = `Top${positionText}: ${METRIC_LABELS[metric]}, after gameweek ${gameweek}`;

  return (
    `<b>${escapeHtml(title)}</b>\n` +
    `<pre>${escapeHtml(tableRows.join('\n'))}</pre>\n` +
    escapeHtml(LEGEND)
  );
}
