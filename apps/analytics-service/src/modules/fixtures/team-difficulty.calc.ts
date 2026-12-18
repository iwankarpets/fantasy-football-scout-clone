import {
  FixtureLite,
  GameweekLite,
  GameweekOpponents,
  TeamDifficultyRow,
} from './team-difficulty.interfaces';

export const DIFFICULTY_HORIZONS = [3, 5] as const;

type ScheduledFixture = FixtureLite & { event: number };

const roundToTwoDecimals = (value: number): number => Math.round(value * 100) / 100;

const isScheduled = (f: FixtureLite): f is ScheduledFixture => f.event !== null;
const isUnplayed = (f: FixtureLite): boolean =>
  f.finished !== true && f.finished_provisional !== true;

const getDifficultyForTeam = (f: ScheduledFixture, teamId: number): number | null =>
  f.team_h === teamId ? f.team_h_difficulty : f.team_a_difficulty;

const isTeamPlaying = (f: ScheduledFixture, teamId: number): boolean =>
  f.team_h === teamId || f.team_a === teamId;

function findFirstUnfinishedGameweekId(fixtures: readonly FixtureLite[]): number | null {
  const events = fixtures
    .filter(isScheduled)
    .filter(isUnplayed)
    .map((f) => f.event);
  return events.length > 0 ? Math.min(...events) : null;
}

function getWindowGameweekIds(
  gameweeks: readonly GameweekLite[],
  startGameweekId: number,
  horizon: number,
): number[] {
  return gameweeks
    .map((gw) => gw.id)
    .filter((id) => id >= startGameweekId && id < startGameweekId + horizon);
}

function buildTeamDifficultyRow(params: {
  teamId: number;
  startGameweekId: number;
  horizon: number;
  windowGameweekIds: readonly number[];
  scheduledFixtures: readonly ScheduledFixture[];
  teamShortNames: ReadonlyMap<number, string>;
}): TeamDifficultyRow {
  const { teamId, startGameweekId, horizon, windowGameweekIds, scheduledFixtures, teamShortNames } =
    params;

  const windowSet = new Set(windowGameweekIds);

  const windowFixtures = scheduledFixtures.filter(
    (f) => windowSet.has(f.event) && isTeamPlaying(f, teamId),
  );

  const matchesByGameweek = new Map<number, number>(windowGameweekIds.map((id) => [id, 0]));
  for (const f of windowFixtures) {
    matchesByGameweek.set(f.event, (matchesByGameweek.get(f.event) ?? 0) + 1);
  }

  const ratings = windowFixtures
    .filter(isUnplayed)
    .map((f) => getDifficultyForTeam(f, teamId))
    .filter((r): r is number => r !== null);
  const ratingsTotal = ratings.reduce((sum, r) => sum + r, 0);

  const opponents: GameweekOpponents[] = windowGameweekIds.map((gw) => ({
    gw,
    fixtures: windowFixtures
      .filter((f) => f.event === gw)
      .map((f) => {
        const isHome = f.team_h === teamId;
        const oppId = isHome ? f.team_a : f.team_h;
        return { opp: teamShortNames.get(oppId) ?? '???', home: isHome };
      }),
  }));

  const perGw = [...matchesByGameweek.values()];

  return {
    team_id: teamId,
    as_of_gameweek: startGameweekId,
    horizon,
    difficulty: ratings.length > 0 ? roundToTwoDecimals(ratingsTotal / ratings.length) : null,
    matches_count: windowFixtures.length,
    has_double: perGw.some((c) => c > 1),
    has_blank: perGw.some((c) => c === 0),
    opponents,
  };
}

export function computeTeamDifficulty(input: {
  teamIds: readonly number[];
  teamShortNames: ReadonlyMap<number, string>;
  gameweeks: readonly GameweekLite[];
  fixtures: readonly FixtureLite[];
  horizons?: readonly number[];
}): TeamDifficultyRow[] {
  const { teamIds, teamShortNames, gameweeks, fixtures } = input;
  const horizons = input.horizons ?? DIFFICULTY_HORIZONS;

  const startGameweekId = findFirstUnfinishedGameweekId(fixtures);
  if (startGameweekId === null) {
    return [];
  }

  const scheduledFixtures = fixtures.filter(isScheduled);

  return horizons.flatMap((horizon) => {
    const windowGameweekIds = getWindowGameweekIds(gameweeks, startGameweekId, horizon);
    return teamIds.map((teamId) =>
      buildTeamDifficultyRow({
        teamId,
        startGameweekId,
        horizon,
        windowGameweekIds,
        scheduledFixtures,
        teamShortNames,
      }),
    );
  });
}
