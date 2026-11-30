import { FULL_MATCH_MINUTES, MatchRecord, RECENT_WINDOW, average, recentMatches } from './types';

const lastMatches = (history: readonly MatchRecord[], matchCount: number): MatchRecord[] =>
  recentMatches(history).slice(0, matchCount);

export function calcAvgMinutes(
  history: readonly MatchRecord[],
  matchCount: number = RECENT_WINDOW,
): number | null {
  return average(lastMatches(history, matchCount).map((match) => match.minutes));
}

export function calcMinutesReliability(
  history: readonly MatchRecord[],
  matchCount: number = RECENT_WINDOW,
  minMinutes: number = FULL_MATCH_MINUTES,
): number | null {
  const startedOrPlayedEnough = lastMatches(history, matchCount).map((match) =>
    match.minutes >= minMinutes ? 1 : 0,
  );

  return average(startedOrPlayedEnough);
}
