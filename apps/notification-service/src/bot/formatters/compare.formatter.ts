import { ComparePlayer, CompareResponse } from '../../clients/analytics-api/analytics-api.types';
import { truncateText, escapeHtml } from './text';

const LABEL_COLUMN_WIDTH = 7;
const PLAYER_COLUMN_WIDTH = 8;
// 4 players: 7 + 1 + 4 * 8 = 40 characters, which fits a phone screen
const PLAYER_NAME_MAX_LENGTH = PLAYER_COLUMN_WIDTH - 1;

const PRICE_TENTHS_PER_MILLION = 10;
const LEADER_MARK = '*';
const EMPTY_CELL = '-';

// Every label must fit into LABEL_COLUMN_WIDTH, otherwise the table columns shift
const ROW_LABELS = {
  team: 'Team',
  position: 'Pos',
  price: 'Price',
  status: 'Status',
  score: 'Rating',
  positionRank: 'Rank',
  form3: 'Form3',
  form5: 'Form5',
  minutesReliability: 'Mins%',
  pointsPerMillion: 'Pts/m',
  xgiPer90: 'xGI/90',
  ownershipTrend: 'Own chg',
  difficulty3: 'Diff3',
  difficulty5: 'Diff5',
  gameweekTypes3: 'DGW/BGW',
} as const;

const STATUS_AVAILABLE = 'a';
const STATUS_DOUBTFUL = 'd';
const STATUSES_NOT_PLAYING = ['i', 's', 'u'];

type BetterDirection = 'high' | 'low';

const isAvailable = (player: ComparePlayer): boolean =>
  !STATUSES_NOT_PLAYING.includes(player.status);

function formatTableRow(label: string, cells: string[]): string {
  const paddedCells = cells.map((cell) => cell.padEnd(PLAYER_COLUMN_WIDTH)).join('');
  return `${label.padEnd(LABEL_COLUMN_WIDTH)} ${paddedCells}`.trimEnd();
}

function findLeaderValue(values: number[], betterDirection?: BetterDirection): number | null {
  if (!betterDirection || values.length < 2) {
    return null;
  }
  const maxValue = Math.max(...values);
  const minValue = Math.min(...values);
  if (maxValue === minValue) {
    return null;
  }
  return betterDirection === 'high' ? maxValue : minValue;
}

/**
 * The row leader is found among all players with a value and marked with *.
 * A player who will not play is never marked, even if the value is the best.
 * If all values are equal, nothing is marked.
 */
function formatNumericRow(
  label: string,
  players: ComparePlayer[],
  getValue: (player: ComparePlayer) => number | null | undefined,
  formatValue: (value: number) => string,
  betterDirection?: BetterDirection,
): string {
  const values = players.map((player) => getValue(player) ?? null);
  const presentValues = values.filter((value): value is number => value !== null);
  const leaderValue = findLeaderValue(presentValues, betterDirection);

  const cells = values.map((value, index) => {
    if (value === null) {
      return EMPTY_CELL;
    }
    const isLeader = value === leaderValue && isAvailable(players[index]);
    return formatValue(value) + (isLeader ? LEADER_MARK : '');
  });
  return formatTableRow(label, cells);
}

function formatStatus(status: string): string {
  if (status === STATUS_AVAILABLE) {
    return 'ok';
  }
  if (status === STATUS_DOUBTFUL) {
    return '!';
  }
  if (STATUSES_NOT_PLAYING.includes(status)) {
    return 'X';
  }
  return status;
}

function formatFixtureFlags(player: ComparePlayer): string {
  const flags = [
    player.fixtures.has_double_3 ? 'DGW' : '',
    player.fixtures.has_blank_3 ? 'BGW' : '',
  ];
  return flags.filter(Boolean).join(' ') || EMPTY_CELL;
}

const formatOneDecimal = (value: number): string => value.toFixed(1);
const formatTwoDecimals = (value: number): string => value.toFixed(2);
const formatRank = (value: number): string => `#${value}`;
const formatPercent = (fraction: number): string => `${Math.round(fraction * 100)}%`;
const formatSignedPercent = (fraction: number): string =>
  `${fraction > 0 ? '+' : ''}${formatPercent(fraction)}`;

export function formatCompare(comparison: CompareResponse): string {
  const { players } = comparison;

  const tableRows = [
    formatTableRow(
      '',
      players.map((player) => truncateText(player.web_name, PLAYER_NAME_MAX_LENGTH)),
    ),
    formatTableRow(
      ROW_LABELS.team,
      players.map((player) => player.team_short_name),
    ),
    formatTableRow(
      ROW_LABELS.position,
      players.map((player) => player.position),
    ),
    formatNumericRow(
      ROW_LABELS.price,
      players,
      (player) => player.now_cost / PRICE_TENTHS_PER_MILLION,
      formatOneDecimal,
    ),
    formatTableRow(
      ROW_LABELS.status,
      players.map((player) => formatStatus(player.status)),
    ),
    formatNumericRow(
      ROW_LABELS.score,
      players,
      (player) => player.metrics?.score,
      formatTwoDecimals,
      'high',
    ),
    formatNumericRow(
      ROW_LABELS.positionRank,
      players,
      (player) => player.metrics?.position_rank,
      formatRank,
      'low',
    ),
    formatNumericRow(
      ROW_LABELS.form3,
      players,
      (player) => player.metrics?.form_3,
      formatTwoDecimals,
      'high',
    ),
    formatNumericRow(
      ROW_LABELS.form5,
      players,
      (player) => player.metrics?.form_5,
      formatTwoDecimals,
      'high',
    ),
    formatNumericRow(
      ROW_LABELS.minutesReliability,
      players,
      (player) => player.metrics?.minutes_reliability,
      formatPercent,
      'high',
    ),
    formatNumericRow(
      ROW_LABELS.pointsPerMillion,
      players,
      (player) => player.metrics?.points_per_million,
      formatTwoDecimals,
      'high',
    ),
    formatNumericRow(
      ROW_LABELS.xgiPer90,
      players,
      (player) => player.metrics?.xgi_per90_5,
      formatTwoDecimals,
      'high',
    ),
    formatNumericRow(
      ROW_LABELS.ownershipTrend,
      players,
      (player) => player.metrics?.ownership_trend,
      formatSignedPercent,
    ),
    formatNumericRow(
      ROW_LABELS.difficulty3,
      players,
      (player) => player.fixtures.difficulty_3,
      formatTwoDecimals,
      'low',
    ),
    formatNumericRow(
      ROW_LABELS.difficulty5,
      players,
      (player) => player.fixtures.difficulty_5,
      formatTwoDecimals,
      'low',
    ),
    formatTableRow(ROW_LABELS.gameweekTypes3, players.map(formatFixtureFlags)),
  ];

  const title =
    comparison.gameweek === null
      ? 'Player comparison'
      : `Player comparison, after gameweek ${comparison.gameweek}`;

  // The legend mentions * only when at least one leader is actually marked
  const hasLeaders = tableRows.some((row) => row.includes(LEADER_MARK));
  const notes = [
    (hasLeaders ? `${LEADER_MARK} leader in the row. ` : '') +
      'Diff: 1 easy, 5 hard. Status: ! doubtful, X will not play.',
    'Own chg: change in ownership. DGW/BGW: double or blank gameweek in the next 3.',
  ];
  if (comparison.mixed_positions) {
    notes.unshift(
      'Players from different positions: rely on the "Rank" row (rank within their own position).',
    );
  }

  const notPlaying = players.filter((player) => !isAvailable(player));
  const unrated = players.filter(
    (player) => isAvailable(player) && (player.metrics === null || player.metrics.score === null),
  );
  if (notPlaying.length > 0) {
    notes.push(`Not playing: ${notPlaying.map((p) => p.web_name).join(', ')}.`);
  }
  if (unrated.length > 0) {
    notes.push(`Not rated (no recent minutes): ${unrated.map((p) => p.web_name).join(', ')}.`);
  }

  return (
    `<b>${escapeHtml(title)}</b>\n` +
    `<pre>${escapeHtml(tableRows.join('\n'))}</pre>\n` +
    escapeHtml(notes.join('\n'))
  );
}
