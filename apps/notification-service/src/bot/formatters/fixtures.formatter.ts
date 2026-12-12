import { TeamDifficultyItem } from '../../clients/analytics-api/analytics-api.types';
import { escapeHtml } from './text';

const TEAM_COLUMN_WIDTH = 3;
const DIFFICULTY_COLUMN_WIDTH = 5;
const MATCHES_COLUMN_WIDTH = 4;

const EMPTY_CELL = '-';
const DOUBLE_GAMEWEEK_FLAG = 'DGW';
const BLANK_GAMEWEEK_FLAG = 'BGW';

const TABLE_HEADER_LABELS = {
  team: 'Tm',
  difficulty: 'Diff',
  matches: 'Mtch',
} as const;

const NO_DATA_MESSAGE = 'No fixture data yet, please try again later.';
const LEGEND =
  'Difficulty: 1 easy, 5 hard. Easiest fixtures first. ' +
  `${DOUBLE_GAMEWEEK_FLAG} double gameweek, ${BLANK_GAMEWEEK_FLAG} a gameweek without a match.`;

function formatDifficulty(difficulty: number | null): string {
  return difficulty === null ? EMPTY_CELL : difficulty.toFixed(2);
}

function formatGameweekFlags(teamItem: TeamDifficultyItem): string {
  const flags = [
    teamItem.has_double ? DOUBLE_GAMEWEEK_FLAG : '',
    teamItem.has_blank ? BLANK_GAMEWEEK_FLAG : '',
  ];
  return flags.filter(Boolean).join(' ');
}

function formatTableHeader(): string {
  return [
    TABLE_HEADER_LABELS.team.padEnd(TEAM_COLUMN_WIDTH),
    TABLE_HEADER_LABELS.difficulty.padStart(DIFFICULTY_COLUMN_WIDTH),
    TABLE_HEADER_LABELS.matches.padStart(MATCHES_COLUMN_WIDTH),
  ].join(' ');
}

function formatTableRow(teamItem: TeamDifficultyItem): string {
  const cells = [
    teamItem.team_short_name.padEnd(TEAM_COLUMN_WIDTH),
    formatDifficulty(teamItem.difficulty).padStart(DIFFICULTY_COLUMN_WIDTH),
    String(teamItem.matches_count).padStart(MATCHES_COLUMN_WIDTH),
    formatGameweekFlags(teamItem),
  ];
  return cells.join(' ').trimEnd();
}

export function formatFixtures(teamItems: TeamDifficultyItem[]): string {
  if (teamItems.length === 0) {
    return NO_DATA_MESSAGE;
  }

  const { horizon, as_of_gameweek: asOfGameweek } = teamItems[0];
  const tableRows = [formatTableHeader(), ...teamItems.map(formatTableRow)];
  const title = `Fixture difficulty for the next ${horizon} gameweeks, starting from gameweek ${asOfGameweek}`;

  return (
    `<b>${escapeHtml(title)}</b>\n` +
    `<pre>${escapeHtml(tableRows.join('\n'))}</pre>\n` +
    escapeHtml(LEGEND)
  );
}
