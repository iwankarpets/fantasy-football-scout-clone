import { ReportTeamFixture } from './reports.types';
import { ReportPayload } from './reports.types';
import { ReportPlayer } from './reports.types';
import { ReportPosition } from './reports.types';

export const PICKS_PER_POSITION = 3;
export const CAPTAIN_COUNT = 3;
export const DIFFERENTIAL_COUNT = 5;
export const AVOID_COUNT = 5;
/** Дифференциал: владение ниже этого процента и рейтинг не ниже порога. */
export const DIFFERENTIAL_MAX_OWNERSHIP = 10;
export const DIFFERENTIAL_MIN_SCORE = 60;
/** «Избегать»: проблемные игроки, которых держит не меньше этого процента менеджеров. */
export const AVOID_MIN_OWNERSHIP = 5;
export const CALENDAR_EASIEST = 5;
export const CALENDAR_HARDEST = 3;

const POSITIONS: ReportPosition[] = ['GKP', 'DEF', 'MID', 'FWD'];
const PROBLEM_STATUSES = ['d', 'i', 's'];

const byScore = (a: ReportPlayer, b: ReportPlayer): number =>
  (b.score ?? 0) - (a.score ?? 0) || a.id - b.id;

const byOwnership = (a: ReportPlayer, b: ReportPlayer): number =>
  (b.ownership_pct ?? 0) - (a.ownership_pct ?? 0) || a.id - b.id;

/**
 * Разбор тура из готовых метрик. Чистая функция: данные приходят снаружи.
 * В подборки попадают только игроки со статусом «играет», с рассчитанным
 * рейтингом и хотя бы одним матчем в целевом туре.
 */
export function buildReport(input: {
  gameweek: number;
  metricsGameweek: number | null;
  players: readonly ReportPlayer[];
  teams: readonly ReportTeamFixture[];
}): ReportPayload {
  const eligible = input.players.filter(
    (p) => p.score !== null && p.status === 'a' && p.next_matches > 0,
  );

  const picks = Object.fromEntries(
    POSITIONS.map((pos) => [
      pos,
      eligible
        .filter((p) => p.position === pos)
        .sort(byScore)
        .slice(0, PICKS_PER_POSITION),
    ]),
  ) as Record<ReportPosition, ReportPlayer[]>;

  const captains = eligible
    .filter((p) => p.position === 'MID' || p.position === 'FWD')
    .sort(byScore)
    .slice(0, CAPTAIN_COUNT);

  const differentials = eligible
    .filter(
      (p) =>
        p.ownership_pct !== null &&
        p.ownership_pct < DIFFERENTIAL_MAX_OWNERSHIP &&
        (p.score ?? 0) >= DIFFERENTIAL_MIN_SCORE,
    )
    .sort(byScore)
    .slice(0, DIFFERENTIAL_COUNT);

  const avoid = input.players
    .filter(
      (p) => PROBLEM_STATUSES.includes(p.status) && (p.ownership_pct ?? 0) >= AVOID_MIN_OWNERSHIP,
    )
    .sort(byOwnership)
    .slice(0, AVOID_COUNT);

  const rated = input.teams
    .filter((t) => t.difficulty !== null)
    .sort((a, b) => (a.difficulty as number) - (b.difficulty as number) || a.team_id - b.team_id);

  return {
    version: 1,
    gameweek: input.gameweek,
    metrics_gameweek: input.metricsGameweek,
    picks,
    captains,
    differentials,
    avoid,
    fixtures: {
      easiest: rated.slice(0, CALENDAR_EASIEST),
      hardest: rated.slice(Math.max(CALENDAR_EASIEST, rated.length - CALENDAR_HARDEST)).reverse(),
      doubles: input.teams.filter((t) => t.has_double).map((t) => t.team_short_name),
      blanks: input.teams.filter((t) => t.has_blank).map((t) => t.team_short_name),
    },
  };
}
