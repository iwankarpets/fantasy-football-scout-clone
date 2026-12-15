import { Injectable, Logger } from '@nestjs/common';
import { calcForm } from './calculators/form';
import { calcAvgMinutes, calcMinutesReliability } from './calculators/minutes';
import { calcOwnershipTrend } from './calculators/ownership-trend';
import { calcPointsPerMillion } from './calculators/points-per-million';
import { computeScores, PositionCode, ScoreInput, WEIGHTS } from './calculators/score';
import { calcXgiPer90 } from './calculators/xGi';
import { MatchRecord } from './calculators/types';
import { MetricsRepository } from './metrics.repository';
import { PlayerMetricsRow, PlayerSource, RecalculateResult } from './metrics.types';

const SHORT_FORM_MATCHES = 3;
const LONG_FORM_MATCHES = 5;

type PlayerMetrics = Omit<PlayerMetricsRow, 'as_of_gameweek' | 'score' | 'position_rank'>;
type PlayerMetricsWithPosition = PlayerMetrics & { position: PositionCode };

function isPositionCode(value: string): value is PositionCode {
  return value in WEIGHTS;
}

function computePlayerMetrics(
  player: PlayerSource,
  position: PositionCode,
  matches: readonly MatchRecord[],
): PlayerMetricsWithPosition {
  return {
    player_id: player.id,
    position,
    form_3: calcForm(matches, SHORT_FORM_MATCHES),
    form_5: calcForm(matches, LONG_FORM_MATCHES),
    avg_minutes_5: calcAvgMinutes(matches),
    minutes_reliability: calcMinutesReliability(matches),
    points_per_million: calcPointsPerMillion(player.total_points, player.now_cost),
    xgi_per90_5: calcXgiPer90(matches),
    ownership_trend: calcOwnershipTrend(matches),
  };
}

function toScoreInput(metrics: PlayerMetricsWithPosition): ScoreInput {
  return {
    playerId: metrics.player_id,
    position: metrics.position,
    form5: metrics.form_5,
    pointsPerMillion: metrics.points_per_million,
    xgiPer90: metrics.xgi_per90_5,
    minutesReliability: metrics.minutes_reliability,
  };
}

function attachScores(
  playersMetrics: readonly PlayerMetricsWithPosition[],
  gameweek: number,
): PlayerMetricsRow[] {
  const scoresByPlayerId = new Map(
    computeScores(playersMetrics.map(toScoreInput)).map((result) => [result.playerId, result]),
  );

  return playersMetrics.map(({ position, ...metrics }) => {
    const scoreResult = scoresByPlayerId.get(metrics.player_id);
    return {
      ...metrics,
      as_of_gameweek: gameweek,
      score: scoreResult?.score ?? null,
      position_rank: scoreResult?.positionRank ?? null,
    };
  });
}

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);
  private previousRecalculation: Promise<unknown> = Promise.resolve();

  constructor(private readonly repository: MetricsRepository) {}

  recalculate(): Promise<RecalculateResult> {
    const recalculation = this.previousRecalculation.then(() => this.performRecalculation());
    this.previousRecalculation = recalculation.catch(() => undefined);
    return recalculation;
  }

  private async performRecalculation(): Promise<RecalculateResult> {
    const startedAt = Date.now();
    const elapsedMs = (): number => Date.now() - startedAt;

    const gameweek = await this.repository.findLatestComputableGameweek();
    if (gameweek === null) {
      this.logger.warn('no finished gameweek with loaded history yet, metrics skipped');
      return { as_of_gameweek: null, players: 0, scored: 0, duration_ms: elapsedMs() };
    }

    const [players, historyByPlayerId] = await Promise.all([
      this.repository.findPlayers(gameweek),
      this.repository.findHistoryUpTo(gameweek),
    ]);

    const playersMetrics = players.flatMap((player) =>
      isPositionCode(player.position)
        ? [computePlayerMetrics(player, player.position, historyByPlayerId.get(player.id) ?? [])]
        : [],
    );

    const rows = attachScores(playersMetrics, gameweek);
    await this.repository.upsertMetrics(rows);

    const result: RecalculateResult = {
      as_of_gameweek: gameweek,
      players: rows.length,
      scored: rows.filter((row) => row.score !== null).length,
      duration_ms: elapsedMs(),
    };
    this.logger.log(`metrics recalculated: ${JSON.stringify(result)}`);
    return result;
  }
}
