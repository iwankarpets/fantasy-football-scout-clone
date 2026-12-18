import { TeamDifficultyItem } from '../../clients/analytics-api/analytics-api.types';
import { escapeHtml } from './text';

const TEAM_WIDTH = 3;
const DIFFICULTY_WIDTH = 4;
const CELL_WIDTH = 4; // 'WHU', 'whu', 'whu*'

const EMPTY_CELL = '-';
const DOUBLE_MARK = '*';

const NO_DATA_MESSAGE = 'No fixture data yet, please try again later.';
const LEGEND =
  'CAPS = home, lower = away, * = double gameweek (see below), - = no match. ' +
  'Difficulty: 1 easy, 5 hard. Easiest fixtures first.';

type OpponentCell = TeamDifficultyItem['opponents'][number]['fixtures'];

function formatDifficulty(difficulty: number | null): string {
  return difficulty === null ? EMPTY_CELL : difficulty.toFixed(2);
}

function formatCell(fixtures: OpponentCell): string {
  if (fixtures.length === 0) {
    return EMPTY_CELL.padEnd(CELL_WIDTH);
  }
  const { opp, home } = fixtures[0];
  const text = home ? opp.toUpperCase() : opp.toLowerCase();
  return (fixtures.length > 1 ? text + DOUBLE_MARK : text).padEnd(CELL_WIDTH);
}

function getGameweeks(teamItems: TeamDifficultyItem[]): number[] {
  return (teamItems[0].opponents ?? []).map((entry) => entry.gw);
}

function formatTableHeader(gameweeks: number[]): string {
  return [
    'Tm'.padEnd(TEAM_WIDTH),
    'Diff'.padStart(DIFFICULTY_WIDTH),
    ...gameweeks.map((gw) => `GW${gw}`.padEnd(CELL_WIDTH)),
  ]
    .join(' ')
    .trimEnd();
}

function formatTableRow(teamItem: TeamDifficultyItem): string {
  return [
    teamItem.team_short_name.padEnd(TEAM_WIDTH),
    formatDifficulty(teamItem.difficulty).padStart(DIFFICULTY_WIDTH),
    ...(teamItem.opponents ?? []).map((entry) => formatCell(entry.fixtures)),
  ]
    .join(' ')
    .trimEnd();
}

function formatDoubleGameweeks(teamItems: TeamDifficultyItem[]): string {
  const lines = teamItems
    .filter((item) => item.has_double)
    .map((item) => {
      const gameweeks = item.opponents
        .filter((entry) => entry.fixtures.length > 1)
        .map((entry) => `GW${entry.gw} (${entry.fixtures.map((f) => f.opp).join(', ')})`);
      return `${item.team_short_name}: ${gameweeks.join('; ')}`;
    });
  return lines.length > 0 ? `\nDGW: ${lines.join(' | ')}` : '';
}

export function formatFixtures(teamItems: TeamDifficultyItem[]): string {
  if (teamItems.length === 0) {
    return NO_DATA_MESSAGE;
  }

  const { horizon, as_of_gameweek: asOfGameweek } = teamItems[0];
  const tableRows = [formatTableHeader(getGameweeks(teamItems)), ...teamItems.map(formatTableRow)];
  const title = `Fixture difficulty for the next ${horizon} gameweeks, starting from gameweek ${asOfGameweek}`;

  return (
    `<b>${escapeHtml(title)}</b>\n` +
    `<pre>${escapeHtml(tableRows.join('\n'))}</pre>\n` +
    escapeHtml(LEGEND + formatDoubleGameweeks(teamItems))
  );
}
