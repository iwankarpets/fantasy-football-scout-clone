import { ReportPayload, ReportPlayer, ReportPosition, ReportTeamFixture } from './reports.types';

export const PICKS_PER_POSITION = 3;
export const CAPTAIN_COUNT = 3;
export const DIFFERENTIAL_COUNT = 5;
export const AVOID_COUNT = 5;
export const DIFFERENTIAL_MAX_OWNERSHIP_PCT = 10;
export const DIFFERENTIAL_MIN_SCORE = 60;
export const AVOID_MIN_OWNERSHIP_PCT = 5;
export const EASIEST_FIXTURES_COUNT = 5;
export const HARDEST_FIXTURES_COUNT = 3;
const MIN_TIER_SCORE = 60;

export const PICKS_BY_POSITION: Record<ReportPosition, number> = {
  GKP: 3,
  DEF: 5,
  MID: 5,
  FWD: 4,
};

export const PRICE_TIERS: Record<ReportPosition, readonly number[]> = {
  GKP: [50],
  DEF: [50, 60],
  MID: [65, 90],
  FWD: [65, 90],
};

const REPORT_POSITIONS: readonly ReportPosition[] = ['GKP', 'DEF', 'MID', 'FWD'];
const CAPTAIN_POSITIONS: readonly ReportPosition[] = ['MID', 'FWD'];
const AVAILABLE_STATUS = 'a';
const PROBLEM_STATUSES: readonly string[] = ['d', 'i', 's', 'u'];
const NEUTRAL_DIFFICULTY = 3;
const DIFFICULTY_STEP = 0.15;

type RatedTeam = ReportTeamFixture & { difficulty: number };

const compareByScoreDesc = (first: ReportPlayer, second: ReportPlayer): number =>
  (second.score ?? 0) - (first.score ?? 0) || first.id - second.id;

const captainRating = (player: ReportPlayer): number => {
  const difficulty = player.next_difficulty ?? NEUTRAL_DIFFICULTY;
  const fixtureFactor = 1 + (NEUTRAL_DIFFICULTY - difficulty) * DIFFICULTY_STEP;
  return (player.form_5 ?? 0) * fixtureFactor * player.next_matches;
};

const compareByCaptainRatingDesc = (first: ReportPlayer, second: ReportPlayer): number =>
  captainRating(second) - captainRating(first) || compareByScoreDesc(first, second);

const compareByOwnershipDesc = (first: ReportPlayer, second: ReportPlayer): number =>
  (second.ownership_pct ?? 0) - (first.ownership_pct ?? 0) || first.id - second.id;

const compareByDifficultyAsc = (first: RatedTeam, second: RatedTeam): number =>
  first.difficulty - second.difficulty || first.team_id - second.team_id;

const isRatedTeam = (team: ReportTeamFixture): team is RatedTeam => team.difficulty !== null;

const isEligiblePick = (player: ReportPlayer): boolean =>
  player.score !== null && player.status === AVAILABLE_STATUS && player.next_matches > 0;

const isDifferential = (player: ReportPlayer): boolean =>
  player.ownership_pct !== null &&
  player.ownership_pct < DIFFERENTIAL_MAX_OWNERSHIP_PCT &&
  (player.score ?? 0) >= DIFFERENTIAL_MIN_SCORE;

const isAvoidCandidate = (player: ReportPlayer): boolean =>
  PROBLEM_STATUSES.includes(player.status) &&
  (player.ownership_pct ?? 0) >= AVOID_MIN_OWNERSHIP_PCT;

const topPlayers = (
  players: readonly ReportPlayer[],
  compare: (first: ReportPlayer, second: ReportPlayer) => number,
  count: number,
): ReportPlayer[] => [...players].sort(compare).slice(0, count);

const tierOf = (player: ReportPlayer): number =>
  PRICE_TIERS[player.position].filter((limit) => player.now_cost >= limit).length;

function pickWithTiers(
  candidates: readonly ReportPlayer[],
  position: ReportPosition,
): ReportPlayer[] {
  const limit = PICKS_BY_POSITION[position];
  const sorted = [...candidates].sort(compareByScoreDesc);
  const chosen = new Map<number, ReportPlayer>();

  // 1. Лучший из каждой ценовой корзины (корзины идут от дешёвой к дорогой)
  const tiers = [...new Set(sorted.map(tierOf))].sort((a, b) => a - b);
  for (const tier of tiers) {
    if (chosen.size >= limit) {
      break;
    }
    const best = sorted.find(
      (player) => tierOf(player) === tier && (player.score ?? 0) >= MIN_TIER_SCORE,
    );
    if (best) {
      chosen.set(best.id, best);
    }
  }

  // 2. Остальные места по общему рейтингу
  for (const player of sorted) {
    if (chosen.size >= limit) {
      break;
    }
    chosen.set(player.id, player);
  }

  return [...chosen.values()].sort(compareByScoreDesc);
}

function buildPicksByPosition(
  eligiblePlayers: readonly ReportPlayer[],
): Record<ReportPosition, ReportPlayer[]> {
  const picks = {} as Record<ReportPosition, ReportPlayer[]>;
  for (const position of REPORT_POSITIONS) {
    picks[position] = pickWithTiers(
      eligiblePlayers.filter((player) => player.position === position),
      position,
    );
  }
  return picks;
}

function pickHardestTeams(easiestFirst: readonly RatedTeam[]): RatedTeam[] {
  const hardestStartIndex = Math.max(
    EASIEST_FIXTURES_COUNT,
    easiestFirst.length - HARDEST_FIXTURES_COUNT,
  );
  return easiestFirst.slice(hardestStartIndex).reverse();
}

const shortNamesOf = (
  teams: readonly ReportTeamFixture[],
  predicate: (team: ReportTeamFixture) => boolean,
): string[] => teams.filter(predicate).map((team) => team.team_short_name);

function buildFixturesSummary(teams: readonly ReportTeamFixture[]): ReportPayload['fixtures'] {
  const ratedTeams = teams.filter(isRatedTeam).sort(compareByDifficultyAsc);

  return {
    easiest: ratedTeams.slice(0, EASIEST_FIXTURES_COUNT),
    hardest: pickHardestTeams(ratedTeams),
    doubles: shortNamesOf(teams, (team) => team.has_double),
    blanks: shortNamesOf(teams, (team) => team.has_blank),
  };
}

export function buildReport(input: {
  gameweek: number;
  metricsGameweek: number | null;
  players: readonly ReportPlayer[];
  teams: readonly ReportTeamFixture[];
}): ReportPayload {
  const eligiblePlayers = input.players.filter(isEligiblePick);
  const picks = buildPicksByPosition(eligiblePlayers);
  const pickedIds = new Set(
    Object.values(picks)
      .flat()
      .map((p) => p.id),
  );

  return {
    version: 1,
    gameweek: input.gameweek,
    metrics_gameweek: input.metricsGameweek,
    picks: buildPicksByPosition(eligiblePlayers),
    captains: topPlayers(
      eligiblePlayers.filter((player) => CAPTAIN_POSITIONS.includes(player.position)),
      compareByCaptainRatingDesc,
      CAPTAIN_COUNT,
    ),
    differentials: topPlayers(
      eligiblePlayers.filter((p) => isDifferential(p) && !pickedIds.has(p.id)),
      compareByScoreDesc,
      DIFFERENTIAL_COUNT,
    ),
    avoid: topPlayers(input.players.filter(isAvoidCandidate), compareByOwnershipDesc, AVOID_COUNT),
    fixtures: buildFixturesSummary(input.teams),
  };
}
