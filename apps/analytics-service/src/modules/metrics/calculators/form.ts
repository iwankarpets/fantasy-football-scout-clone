import { MatchRecord, average, recentMatches } from './types';

export function calcForm(history: readonly MatchRecord[], matchCount: number): number | null {
  const appearances = recentMatches(history)
    .filter((match) => match.minutes > 0)
    .slice(0, matchCount);

  return average(appearances.map((match) => match.total_points));
}
