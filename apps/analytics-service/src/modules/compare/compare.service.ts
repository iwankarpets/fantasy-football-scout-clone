import { Injectable, NotFoundException } from '@nestjs/common';
import { CompareRepository } from './compare.repository';
import { ComparePlayerDto, CompareResponseDto, CompareRow } from './compare.types';

@Injectable()
export class CompareService {
  constructor(private readonly compareRepository: CompareRepository) {}

  async compare(playerIds: number[]): Promise<CompareResponseDto> {
    const comparisonRows = await this.compareRepository.findRows(playerIds);
    const rowByPlayerId = new Map(comparisonRows.map((row) => [row.id, row]));

    const missingPlayerIds = playerIds.filter((playerId) => !rowByPlayerId.has(playerId));
    if (missingPlayerIds.length > 0) {
      throw new NotFoundException(`Unknown player ids: ${missingPlayerIds.join(', ')}`);
    }

    const players = playerIds.map((playerId) =>
      this.toComparePlayerDto(rowByPlayerId.get(playerId)!),
    );
    const uniquePositions = new Set(players.map((player) => player.position));
    const rowWithMetrics = comparisonRows.find((row) => row.as_of_gameweek !== null);

    return {
      gameweek: rowWithMetrics?.as_of_gameweek ?? null,
      mixed_positions: uniquePositions.size > 1,
      players,
    };
  }

  private toComparePlayerDto(row: CompareRow): ComparePlayerDto {
    const hasMetrics = row.as_of_gameweek !== null;

    return {
      id: row.id,
      web_name: row.web_name,
      team_short_name: row.team_short_name,
      position: row.position,
      now_cost: row.now_cost,
      status: row.status,
      metrics: hasMetrics
        ? {
            form_3: row.form_3,
            form_5: row.form_5,
            avg_minutes_5: row.avg_minutes_5,
            minutes_reliability: row.minutes_reliability,
            points_per_million: row.points_per_million,
            xgi_per90_5: row.xgi_per90_5,
            ownership_trend: row.ownership_trend,
            position_rank: row.position_rank,
            score: row.score,
          }
        : null,
      fixtures: {
        difficulty_3: row.difficulty_3,
        difficulty_5: row.difficulty_5,
        has_double_3: row.has_double_3,
        has_blank_3: row.has_blank_3,
      },
    };
  }
}
