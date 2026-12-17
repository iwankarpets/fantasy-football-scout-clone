import {
  ReportPlayer,
  ReportPosition,
  ReportTeamFixture,
  StoredReport,
} from '../../clients/analytics-api/analytics-api.types';
import { escapeHtml } from './text';

const POSITION_ORDER: ReportPosition[] = ['GKP', 'DEF', 'MID', 'FWD'];

const PLAYER_STATUS_TEXT: Record<string, string> = {
  d: 'doubtful',
  i: 'injured',
  s: 'suspended',
  u: 'unavailable',
};

const PRICE_TENTHS_PER_MILLION = 10;
const DIFFERENTIAL_OWNERSHIP_LIMIT_PERCENT = 10;
const FIXTURE_HORIZON_GAMEWEEKS = 3;

const EMPTY_VALUE = '-';
const NONE_SUITABLE_TEXT = 'none suitable';
const DOUBLE_GAMEWEEK_MARK = ' x2';

function formatPriceInMillions(player: ReportPlayer): string {
  return (player.now_cost / PRICE_TENTHS_PER_MILLION).toFixed(1);
}

function formatDoubleGameweekMark(player: ReportPlayer): string {
  return player.next_matches > 1 ? DOUBLE_GAMEWEEK_MARK : '';
}

function formatPlayerSummary(player: ReportPlayer): string {
  const name = escapeHtml(player.web_name);
  const team = escapeHtml(player.team_short_name);
  return `${name} ${team} ${formatPriceInMillions(player)}${formatDoubleGameweekMark(player)}`;
}

function formatNullableNumber(value: number | null, fractionDigits = 1): string {
  return value === null ? EMPTY_VALUE : value.toFixed(fractionDigits);
}

function formatTeamFixtures(teamFixtures: ReportTeamFixture[]): string {
  if (teamFixtures.length === 0) {
    return 'none';
  }
  return teamFixtures
    .map(
      (teamFixture) =>
        `${escapeHtml(teamFixture.team_short_name)} ${formatNullableNumber(teamFixture.difficulty)}`,
    )
    .join(', ');
}

/** Formats an ISO timestamp as "DD.MM HH:mm UTC". */
function formatUtcTimestamp(isoTimestamp: string): string {
  const isoString = new Date(isoTimestamp).toISOString(); // YYYY-MM-DDTHH:mm:ss.sssZ
  const day = isoString.slice(8, 10);
  const month = isoString.slice(5, 7);
  const time = isoString.slice(11, 16);
  return `${day}.${month} ${time} UTC`;
}

export function formatReport(storedReport: StoredReport): string {
  const report = storedReport.payload;
  const messageLines: string[] = [];

  messageLines.push(`<b>Gameweek ${report.gameweek} analysis</b>`);
  const metricsBasis =
    report.metrics_gameweek === null ? '' : `Metrics as of gameweek ${report.metrics_gameweek}. `;
  messageLines.push(
    escapeHtml(`${metricsBasis}Generated ${formatUtcTimestamp(storedReport.generated_at)}.`),
  );

  messageLines.push('\n<b>Who to pick</b>');
  for (const position of POSITION_ORDER) {
    const pickedPlayers = report.picks[position] ?? [];
    const pickedPlayersText =
      pickedPlayers.length === 0
        ? NONE_SUITABLE_TEXT
        : pickedPlayers.map(formatPlayerSummary).join(', ');
    messageLines.push(`${position}: ${pickedPlayersText}`);
  }

  messageLines.push('\n<b>Captain</b>');
  if (report.captains.length === 0) {
    messageLines.push(NONE_SUITABLE_TEXT);
  }
  report.captains.forEach((player, index) => {
    const form = formatNullableNumber(player.form_5);
    const difficulty = formatNullableNumber(player.next_difficulty);
    messageLines.push(
      `${index + 1}. ${formatPlayerSummary(player)} · form ${form} · difficulty ${difficulty}`,
    );
  });

  messageLines.push(
    `\n<b>Differentials</b> (ownership below ${DIFFERENTIAL_OWNERSHIP_LIMIT_PERCENT}%)`,
  );
  if (report.differentials.length === 0) {
    messageLines.push(NONE_SUITABLE_TEXT);
  }
  for (const player of report.differentials) {
    const ownership = formatNullableNumber(player.ownership_pct);
    const score = formatNullableNumber(player.score, 0);
    messageLines.push(`${formatPlayerSummary(player)} · own. ${ownership}% · rating ${score}`);
  }

  messageLines.push('\n<b>Who to avoid</b>');
  if (report.avoid.length === 0) {
    messageLines.push('no popular players with problems');
  }
  for (const player of report.avoid) {
    const name = escapeHtml(player.web_name);
    const team = escapeHtml(player.team_short_name);
    const ownership = formatNullableNumber(player.ownership_pct);
    const statusText = escapeHtml(PLAYER_STATUS_TEXT[player.status] ?? player.status);
    messageLines.push(`${name} ${team} · own. ${ownership}% · ${statusText}`);
  }

  messageLines.push(
    `\n<b>Fixtures for the next ${FIXTURE_HORIZON_GAMEWEEKS} gameweeks</b> (1 = easy, 5 = hard)`,
  );
  messageLines.push(`Easiest: ${formatTeamFixtures(report.fixtures.easiest)}`);
  messageLines.push(`Hardest: ${formatTeamFixtures(report.fixtures.hardest)}`);
  if (report.fixtures.doubles.length > 0) {
    messageLines.push(`Double gameweek: ${escapeHtml(report.fixtures.doubles.join(', '))}`);
  }
  if (report.fixtures.blanks.length > 0) {
    messageLines.push(`Blank gameweek: ${escapeHtml(report.fixtures.blanks.join(', '))}`);
  }

  const shownPlayers = [
    ...POSITION_ORDER.flatMap((position) => report.picks[position] ?? []),
    ...report.captains,
    ...report.differentials,
  ];
  if (shownPlayers.some((player) => player.next_matches > 1)) {
    messageLines.push(`\n${DOUBLE_GAMEWEEK_MARK.trim()} = double gameweek`);
  }
  messageLines.push('\nStatuses and news change: check your watchlist before the deadline.');
  const text = messageLines.join('\n');
  return text.length > 4000 ? text.slice(0, 3990) + '\n…' : text;
}
