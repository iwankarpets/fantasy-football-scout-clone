import { roundTo } from './types';

export type PositionCode = 'GKP' | 'DEF' | 'MID' | 'FWD';

const SCORE_COMPONENTS = ['form5', 'pointsPerMillion', 'xgiPer90', 'minutesReliability'] as const;
export type ScoreComponent = (typeof SCORE_COMPONENTS)[number];

export interface ScoreInput extends Record<ScoreComponent, number | null> {
  playerId: number;
  position: PositionCode;
}

export interface ScoreResult {
  playerId: number;
  score: number | null;
  positionRank: number | null;
}

export const WEIGHTS: Record<PositionCode, Record<ScoreComponent, number>> = {
  GKP: { form5: 0.4, pointsPerMillion: 0.2, xgiPer90: 0, minutesReliability: 0.4 },
  DEF: { form5: 0.35, pointsPerMillion: 0.2, xgiPer90: 0.1, minutesReliability: 0.35 },
  MID: { form5: 0.3, pointsPerMillion: 0.15, xgiPer90: 0.3, minutesReliability: 0.25 },
  FWD: { form5: 0.3, pointsPerMillion: 0.15, xgiPer90: 0.35, minutesReliability: 0.2 },
};

export const MIN_RELIABILITY_FOR_SCORE = 0.4;

const MAX_SCORE = 100;
const SCORE_DECIMALS = 2;

type ComponentPools = Record<ScoreComponent, number[]>;
type ScoredPlayer = { playerId: number; score: number };

function percentRank(value: number, values: readonly number[]): number {
  let lessCount = 0;
  let equalCount = 0;
  for (const other of values) {
    if (other < value) {
      lessCount += 1;
    } else if (other === value) {
      equalCount += 1;
    }
  }
  return (lessCount + 0.5 * equalCount) / values.length;
}

const isEligibleForScore = (player: ScoreInput): boolean =>
  player.form5 !== null && (player.minutesReliability ?? 0) >= MIN_RELIABILITY_FOR_SCORE;

const createUnratedResult = (playerId: number): ScoreResult => ({
  playerId,
  score: null,
  positionRank: null,
});

function groupByPosition(players: readonly ScoreInput[]): Map<PositionCode, ScoreInput[]> {
  const groups = new Map<PositionCode, ScoreInput[]>();
  for (const player of players) {
    const group = groups.get(player.position);
    if (group) {
      group.push(player);
    } else {
      groups.set(player.position, [player]);
    }
  }
  return groups;
}

function buildComponentPools(group: readonly ScoreInput[]): ComponentPools {
  const pools = {} as ComponentPools;
  for (const component of SCORE_COMPONENTS) {
    pools[component] = group
      .map((player) => player[component])
      .filter((value): value is number => value !== null);
  }
  return pools;
}

function computeWeightedScore(
  player: ScoreInput,
  position: PositionCode,
  pools: ComponentPools,
): number | null {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const component of SCORE_COMPONENTS) {
    const value = player[component];
    const weight = WEIGHTS[position][component];
    if (value === null || weight === 0) {
      continue;
    }
    weightedSum += weight * percentRank(value, pools[component]);
    totalWeight += weight;
  }

  return totalWeight > 0 ? (weightedSum / totalWeight) * MAX_SCORE : null;
}

/** Scores and ranks one position group; best score first, ties broken by playerId. */
function rankPositionGroup(group: readonly ScoreInput[], position: PositionCode): ScoreResult[] {
  const pools = buildComponentPools(group);

  return group
    .map((player) => ({
      playerId: player.playerId,
      score: computeWeightedScore(player, position, pools),
    }))
    .filter((entry): entry is ScoredPlayer => entry.score !== null)
    .sort((a, b) => b.score - a.score || a.playerId - b.playerId)
    .map((entry, index) => ({
      playerId: entry.playerId,
      score: roundTo(entry.score, SCORE_DECIMALS),
      positionRank: index + 1,
    }));
}

export function computeScores(inputs: readonly ScoreInput[]): ScoreResult[] {
  const resultsByPlayerId = new Map<number, ScoreResult>(
    inputs.map((player) => [player.playerId, createUnratedResult(player.playerId)]),
  );

  const groups = groupByPosition(inputs.filter(isEligibleForScore));
  for (const [position, group] of groups) {
    for (const result of rankPositionGroup(group, position)) {
      resultsByPlayerId.set(result.playerId, result);
    }
  }

  return inputs.map(
    (player) => resultsByPlayerId.get(player.playerId) ?? createUnratedResult(player.playerId),
  );
}
