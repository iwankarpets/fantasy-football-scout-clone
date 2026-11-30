import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { computeTeamDifficulty, DIFFICULTY_HORIZONS } from './team-difficulty.calc';
import { TeamDifficultyRepository } from './team-difficulty.repository';
import {
  TeamDifficultyItemDto,
  TeamDifficultyRecalculationSummary,
} from './team-difficulty.interfaces';

const DEFAULT_DIFFICULTY_HORIZON = 3;

@Injectable()
export class TeamDifficultyService {
  private readonly logger = new Logger(TeamDifficultyService.name);

  constructor(private readonly teamDifficultyRepository: TeamDifficultyRepository) {}

  async recalculate(): Promise<TeamDifficultyRecalculationSummary> {
    const calculationInput = await this.teamDifficultyRepository.loadCalculationInput();
    const calculatedRows = computeTeamDifficulty(calculationInput);
    const upsertedRowsCount = await this.teamDifficultyRepository.upsertMany(calculatedRows);
    const asOfGameweek = calculatedRows[0]?.as_of_gameweek ?? null;

    this.logger.log(
      `team_fixture_difficulty: ${upsertedRowsCount} rows, as_of_gameweek=${asOfGameweek}`,
    );
    return { rows: upsertedRowsCount, as_of_gameweek: asOfGameweek };
  }

  listLatest(horizon = DEFAULT_DIFFICULTY_HORIZON): Promise<TeamDifficultyItemDto[]> {
    const isSupportedHorizon = (DIFFICULTY_HORIZONS as readonly number[]).includes(horizon);
    if (!isSupportedHorizon) {
      throw new BadRequestException(`horizon must be one of: ${DIFFICULTY_HORIZONS.join(', ')}`);
    }
    return this.teamDifficultyRepository.findLatestByHorizon(horizon);
  }
}
