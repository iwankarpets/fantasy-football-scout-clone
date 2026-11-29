import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CompareRepository, CompareRow } from './compare.repository';
import { ComparePlayerDto, CompareResponseDto } from './compare.types';

export const MIN_COMPARE = 2;
export const MAX_COMPARE = 4;

@Injectable()
export class CompareService {
  constructor(private readonly repository: CompareRepository) {}

  async compare(playerIds: unknown): Promise<CompareResponseDto> {
    const ids = this.validate(playerIds);

    const rows = await this.repository.findRows(ids);
    const byId = new Map(rows.map((r) => [r.id, r]));
    const unknown = ids.filter((id) => !byId.has(id));
    if (unknown.length > 0) {
      throw new NotFoundException(`Unknown player ids: ${unknown.join(', ')}`);
    }

    const players = ids.map((id) => this.toDto(byId.get(id)!));
    return {
      gameweek: rows.find((r) => r.as_of_gameweek !== null)?.as_of_gameweek ?? null,
      mixed_positions: new Set(players.map((p) => p.position)).size > 1,
      players,
    };
  }

  private validate(value: unknown): number[] {
    if (!Array.isArray(value) || !value.every((v) => Number.isInteger(v) && v > 0)) {
      throw new BadRequestException('player_ids must be an array of positive integers');
    }
    const ids = [...new Set(value as number[])];
    if (ids.length < MIN_COMPARE || ids.length > MAX_COMPARE) {
      throw new BadRequestException(
        `player_ids must contain ${MIN_COMPARE} to ${MAX_COMPARE} different players`,
      );
    }
    return ids;
  }

  private toDto(r: CompareRow): ComparePlayerDto {
    return {
      id: r.id,
      web_name: r.web_name,
      team_short_name: r.team_short_name,
      position: r.position,
      now_cost: r.now_cost,
      status: r.status,
      metrics:
        r.as_of_gameweek === null
          ? null
          : {
              form_3: r.form_3,
              form_5: r.form_5,
              avg_minutes_5: r.avg_minutes_5,
              minutes_reliability: r.minutes_reliability,
              points_per_million: r.points_per_million,
              xgi_per90_5: r.xgi_per90_5,
              ownership_trend: r.ownership_trend,
              position_rank: r.position_rank,
              score: r.score,
            },
      fixtures: {
        difficulty_3: r.difficulty_3,
        difficulty_5: r.difficulty_5,
        has_double_3: r.has_double_3,
        has_blank_3: r.has_blank_3,
      },
    };
  }
}
