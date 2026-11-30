import { FixtureLite, GameweekLite, TeamDifficultyRow } from './team-difficulty.interfaces';

export const DIFFICULTY_HORIZONS = [3, 5] as const;

/** Несыгранный матч с известным туром. */
type UpcomingFixture = FixtureLite & { event: number };

const roundToTwoDecimals = (value: number): number => Math.round(value * 100) / 100;

const isUpcomingFixture = (fixture: FixtureLite): fixture is UpcomingFixture =>
  fixture.event !== null && fixture.finished !== true && fixture.finished_provisional !== true;

const getDifficultyForTeam = (fixture: UpcomingFixture, teamId: number): number | null =>
  fixture.team_h === teamId ? fixture.team_h_difficulty : fixture.team_a_difficulty;

const isTeamPlaying = (fixture: UpcomingFixture, teamId: number): boolean =>
  fixture.team_h === teamId || fixture.team_a === teamId;

function findFirstUnfinishedGameweekId(gameweeks: readonly GameweekLite[]): number | null {
  const unfinishedIds = gameweeks
    .filter((gameweek) => gameweek.finished !== true)
    .map((gameweek) => gameweek.id);

  return unfinishedIds.length > 0 ? Math.min(...unfinishedIds) : null;
}

function getWindowGameweekIds(
  gameweeks: readonly GameweekLite[],
  startGameweekId: number,
  horizon: number,
): number[] {
  return gameweeks
    .map((gameweek) => gameweek.id)
    .filter((id) => id >= startGameweekId && id < startGameweekId + horizon);
}

function buildTeamDifficultyRow(params: {
  teamId: number;
  startGameweekId: number;
  horizon: number;
  windowGameweekIds: readonly number[];
  upcomingFixtures: readonly UpcomingFixture[];
}): TeamDifficultyRow {
  const { teamId, startGameweekId, horizon, windowGameweekIds, upcomingFixtures } = params;

  const windowGameweekSet = new Set(windowGameweekIds);
  const teamFixtures = upcomingFixtures.filter(
    (fixture) => windowGameweekSet.has(fixture.event) && isTeamPlaying(fixture, teamId),
  );

  const matchesByGameweek = new Map<number, number>(
    windowGameweekIds.map((gameweekId) => [gameweekId, 0]),
  );
  for (const fixture of teamFixtures) {
    matchesByGameweek.set(fixture.event, (matchesByGameweek.get(fixture.event) ?? 0) + 1);
  }

  const ratings = teamFixtures
    .map((fixture) => getDifficultyForTeam(fixture, teamId))
    .filter((rating): rating is number => rating !== null);
  const ratingsTotal = ratings.reduce((total, rating) => total + rating, 0);

  const matchesPerGameweek = [...matchesByGameweek.values()];

  return {
    team_id: teamId,
    as_of_gameweek: startGameweekId,
    horizon,
    difficulty: ratings.length > 0 ? roundToTwoDecimals(ratingsTotal / ratings.length) : null,
    matches_count: teamFixtures.length,
    has_double: matchesPerGameweek.some((count) => count > 1),
    has_blank: matchesPerGameweek.some((count) => count === 0),
  };
}

export function computeTeamDifficulty(input: {
  teamIds: readonly number[];
  gameweeks: readonly GameweekLite[];
  fixtures: readonly FixtureLite[];
  horizons?: readonly number[];
}): TeamDifficultyRow[] {
  const { teamIds, gameweeks, fixtures } = input;
  const horizons = input.horizons ?? DIFFICULTY_HORIZONS;

  const startGameweekId = findFirstUnfinishedGameweekId(gameweeks);
  if (startGameweekId === null) {
    return [];
  }

  const upcomingFixtures = fixtures.filter(isUpcomingFixture);

  return horizons.flatMap((horizon) => {
    const windowGameweekIds = getWindowGameweekIds(gameweeks, startGameweekId, horizon);

    return teamIds.map((teamId) =>
      buildTeamDifficultyRow({
        teamId,
        startGameweekId,
        horizon,
        windowGameweekIds,
        upcomingFixtures,
      }),
    );
  });
}
