import { Injectable } from '@nestjs/common';
import { MetricsService } from '../metrics/metrics.service';
import { scopeFromUpdated, SyncService } from './sync.service';
import { TeamDifficultyService } from '../fixtures/team-difficulty.service';
import { SnapshotReadyData } from './sync.types';

/** Минимальный вид data события snapshot.ready (см. SnapshotReadyV1 в libs/contracts). */

@Injectable()
export class SnapshotReadyHandler {
  constructor(
    private readonly syncService: SyncService,
    private readonly metricsService: MetricsService,
    private readonly difficultyService: TeamDifficultyService,
  ) {}

  async apply(data: SnapshotReadyData): Promise<void> {
    const scope = scopeFromUpdated(data.updated);
    if (!scope.reference && !scope.history) {
      return;
    }
    await this.syncService.run(scope);
    if (scope.reference) {
      await this.difficultyService.recalculate();
    }
    await this.metricsService.recalculate();
  }
}
