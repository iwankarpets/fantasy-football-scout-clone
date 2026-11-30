export interface MatchRecord {
  round: number;
  fixture: number;
  minutes: number;
  total_points: number;
  expected_goal_involvements: number;
  selected: number;
}

export const RECENT_WINDOW = 5;

export function recentMatches(history: readonly MatchRecord[]): MatchRecord[] {
  return [...history].sort((a, b) => b.round - a.round || b.fixture - a.fixture);
}

export function sum(values: readonly number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}

export function roundTo(value: number, digits = 3): number {
  const k = 10 ** digits;
  return Math.round(value * k) / k;
}

export const FULL_MATCH_MINUTES = 60;

export const average = (values: readonly number[]): number | null =>
  values.length > 0 ? roundTo(sum(values) / values.length) : null;

export const MINUTES_PER_MATCH = 90;

export const lastMatches = (history: readonly MatchRecord[], matchCount: number): MatchRecord[] =>
  recentMatches(history).slice(0, matchCount);
