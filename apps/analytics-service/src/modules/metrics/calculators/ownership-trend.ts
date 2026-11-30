import { MatchRecord, roundTo } from './types';

const pickLatestByRound = (matches: readonly MatchRecord[]): MatchRecord =>
  matches.reduce((latest, match) => (match.round > latest.round ? match : latest));

export function calcOwnershipTrend(history: readonly MatchRecord[], roundsBack = 3): number | null {
  if (history.length === 0) {
    return null;
  }

  const latestMatch = pickLatestByRound(history);

  const baselineCandidates = history.filter(
    (match) => match.round <= latestMatch.round - roundsBack,
  );
  if (baselineCandidates.length === 0) {
    return null;
  }

  const baselineMatch = pickLatestByRound(baselineCandidates);
  if (baselineMatch.selected <= 0) {
    return null;
  }

  return roundTo((latestMatch.selected - baselineMatch.selected) / baselineMatch.selected);
}
