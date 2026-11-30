import { MINUTES_PER_MATCH, MatchRecord, RECENT_WINDOW, lastMatches, roundTo, sum } from './types';

const MIN_TOTAL_MINUTES_FOR_XGI = 90;

export function calcXgiPer90(
  history: readonly MatchRecord[],
  matchCount: number = RECENT_WINDOW,
  minTotalMinutes: number = MIN_TOTAL_MINUTES_FOR_XGI,
): number | null {
  const matches = lastMatches(history, matchCount);

  const totalMinutes = sum(matches.map((match) => match.minutes));
  if (totalMinutes < minTotalMinutes) {
    return null;
  }

  const totalXgi = sum(matches.map((match) => match.expected_goal_involvements));
  return roundTo((totalXgi / totalMinutes) * MINUTES_PER_MATCH);
}
