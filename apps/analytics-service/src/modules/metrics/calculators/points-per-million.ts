import { roundTo } from './types';

const COST_UNITS_PER_MILLION = 10;

export function calcPointsPerMillion(totalPoints: number, nowCost: number): number | null {
  if (nowCost <= 0) {
    return null;
  }
  return roundTo(totalPoints / (nowCost / COST_UNITS_PER_MILLION));
}
