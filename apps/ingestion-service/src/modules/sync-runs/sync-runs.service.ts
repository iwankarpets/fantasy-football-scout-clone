import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { SyncRunPatch } from './sync-run.types';
import { SyncRunsRepository } from './sync-runs.repository';

@Injectable()
export class SyncRunsService {
  constructor(private readonly syncRunsRepository: SyncRunsRepository) {}

  start(endpoint: string): Promise<number> {
    return this.syncRunsRepository.create(endpoint);
  }

  finish(runId: number, patch: SyncRunPatch, manager?: EntityManager): Promise<void> {
    return this.syncRunsRepository.finish(runId, patch, manager);
  }

  lastSuccessHash(endpoint: string): Promise<string | null> {
    return this.syncRunsRepository.findLastSuccessHash(endpoint);
  }
}
