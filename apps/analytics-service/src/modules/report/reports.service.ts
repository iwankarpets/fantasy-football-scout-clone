import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { OutboxService } from '../../events/outbox/outbox.service';
import { TeamDifficultyService } from '../fixtures/team-difficulty.service';
import { buildReport } from './reports.builder';
import { ReportPayload, StoredReport } from './reports.types';
import { ReportsRepository } from './reports.repository';
import { ReportReadyV1 } from '@app/contracts';

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly repository: ReportsRepository,
    private readonly difficulty: TeamDifficultyService,
    private readonly outbox: OutboxService,
  ) {}

  /** Строит разбор ближайшего тура заново и сохраняет; повторный вызов перезаписывает. Без рассылки. */
  async generate(): Promise<StoredReport> {
    const { gameweek, payload } = await this.build();
    const stored = await this.repository.upsert(gameweek, payload);
    this.logger.log(`report generated for gameweek ${gameweek}, id=${stored.id}`);
    return stored;
  }

  /**
   * То же, но отчёт и событие report.ready пишутся в переданной транзакции.
   * Ключ дедупликации гарантирует одно объявление на тур, даже если дедлайн-событие придёт повторно.
   */
  async generateAndAnnounce(manager: EntityManager, correlationId?: string): Promise<StoredReport> {
    const { gameweek, payload } = await this.build();
    const stored = await this.repository.upsert(gameweek, payload, manager);
    await this.outbox.add(
      ReportReadyV1,
      { gameweek_number: gameweek, report_id: Number(stored.id) },
      manager,
      { correlationId, dedupKey: `report.ready:${gameweek}` },
    );
    this.logger.log(`report generated and announced for gameweek ${gameweek}, id=${stored.id}`);
    return stored;
  }

  /** Разбор ближайшего тура; если его ещё нет, создаётся по первому запросу. */
  async getLatest(): Promise<StoredReport> {
    const gameweek = await this.repository.targetGameweek();
    if (gameweek !== null) {
      return (await this.repository.findByGameweek(gameweek)) ?? this.generate();
    }
    const last = await this.repository.findLatestStored();
    if (!last) {
      throw new NotFoundException('No reports yet');
    }
    return last;
  }

  private async build(): Promise<{ gameweek: number; payload: ReportPayload }> {
    const gameweek = await this.repository.targetGameweek();
    if (gameweek === null) {
      throw new NotFoundException('No upcoming gameweek');
    }

    const [metricsGameweek, players, teams] = await Promise.all([
      this.repository.metricsGameweek(),
      this.repository.loadPlayers(gameweek),
      this.difficulty.list(3),
    ]);
    if (!players.some((p) => p.score !== null)) {
      throw new NotFoundException('Metrics are not calculated yet');
    }

    const payload = buildReport({
      gameweek,
      metricsGameweek,
      players,
      teams: teams.map((t) => ({
        team_id: t.team_id,
        team_short_name: t.team_short_name,
        difficulty: t.difficulty,
        has_double: t.has_double,
        has_blank: t.has_blank,
      })),
    });
    return { gameweek, payload };
  }
}
