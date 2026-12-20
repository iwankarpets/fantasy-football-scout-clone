import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ReportReadyV1 } from '@app/contracts';
import { OutboxService } from '../../events/outbox/outbox.service';
import { TeamDifficultyService } from '../fixtures/team-difficulty.service';
import { buildReport } from './reports.builder';
import { ReportsRepository } from './reports.repository';
import { ReportPayload, ReportPlayer, ReportTeamFixture, StoredReport } from './reports.types';

const REPORT_DIFFICULTY_HORIZON = 3;
const REPORT_TTL_MS = 15 * 60 * 1000;

type TeamDifficulty = Awaited<ReturnType<TeamDifficultyService['listLatest']>>[number];

interface BuiltReport {
  gameweek: number;
  payload: ReportPayload;
}

const toReportTeam = (team: TeamDifficulty): ReportTeamFixture => ({
  team_id: team.team_id,
  team_short_name: team.team_short_name,
  difficulty: team.difficulty,
  has_double: team.has_double,
  has_blank: team.has_blank,
});

const hasAnyScore = (players: readonly ReportPlayer[]): boolean =>
  players.some((player) => player.score !== null);

const isFresh = (report: StoredReport): boolean =>
  Date.now() - new Date(report.generated_at).getTime() < REPORT_TTL_MS;

const reportReadyDedupKey = (gameweek: number): string => `report.ready:${gameweek}`;

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly repository: ReportsRepository,
    private readonly teamDifficultyService: TeamDifficultyService,
    private readonly outbox: OutboxService,
  ) {}

  async generate(): Promise<StoredReport> {
    const { gameweek, report } = await this.buildAndStore();
    this.logger.log(`report generated for gameweek ${gameweek}, id=${report.id}`);
    return report;
  }

  async generateAndAnnounce(
    manager: EntityManager,
    correlationId?: string,
    gameweekNumber?: number,
  ): Promise<StoredReport> {
    const { gameweek, report } = await this.buildAndStore(manager, gameweekNumber);
    await this.outbox.add(
      ReportReadyV1,
      { gameweek_number: gameweek, report_id: report.id },
      manager,
      { correlationId, dedupKey: reportReadyDedupKey(gameweek) },
    );

    this.logger.log(`report generated and announced for gameweek ${gameweek}, id=${report.id}`);
    return report;
  }

  async getByGameweek(gameweek: number): Promise<StoredReport> {
    const report = await this.repository.findByGameweek(gameweek);
    if (!report) {
      throw new NotFoundException(`No report for gameweek ${gameweek}`);
    }
    return report;
  }

  async getLatest(): Promise<StoredReport> {
    const targetGameweek = await this.repository.findTargetGameweek();

    if (targetGameweek !== null) {
      const existing = await this.repository.findByGameweek(targetGameweek);
      const metricsGw = await this.repository.findLatestMetricsGameweek();
      if (existing && existing.payload.metrics_gameweek === metricsGw && isFresh(existing)) {
        return existing;
      }
      return this.generate();
    }

    const latestStoredReport = await this.repository.findLatestStored();
    if (!latestStoredReport) {
      throw new NotFoundException('No reports yet');
    }
    return latestStoredReport;
  }

  private async buildAndStore(
    manager?: EntityManager,
    gameweekNumber?: number,
  ): Promise<{ gameweek: number; report: StoredReport }> {
    const { gameweek, payload } = await this.buildPayload(gameweekNumber);
    const report = await this.repository.upsertReport(gameweek, payload, manager);
    return { gameweek, report };
  }

  private async buildPayload(gameweekNumber?: number): Promise<BuiltReport> {
    const gameweek = gameweekNumber ?? (await this.repository.findTargetGameweek());
    if (gameweek === null) {
      throw new NotFoundException('No upcoming gameweek');
    }

    const [metricsGameweek, players, teamsDifficulty] = await Promise.all([
      this.repository.findLatestMetricsGameweek(),
      this.repository.findPlayersWithMetrics(gameweek),
      this.teamDifficultyService.listLatest(REPORT_DIFFICULTY_HORIZON),
    ]);

    if (!hasAnyScore(players)) {
      throw new NotFoundException('Metrics are not calculated yet');
    }

    const payload = buildReport({
      gameweek,
      metricsGameweek,
      players,
      teams: teamsDifficulty.map(toReportTeam),
    });

    return { gameweek, payload };
  }
}
