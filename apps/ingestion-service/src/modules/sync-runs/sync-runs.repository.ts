import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { SyncRun, SyncRunStatus } from '../../database/entities/sync-run.entity';
import { SyncRunPatch } from './sync-run.types';

const RUNNING_STATUS: SyncRunStatus = 'running';
const SUCCESS_STATUS: SyncRunStatus = 'success';

@Injectable()
export class SyncRunsRepository {
  constructor(
    @InjectRepository(SyncRun)
    private readonly defaultRepository: Repository<SyncRun>,
  ) {}

  async create(endpoint: string): Promise<number> {
    const run = await this.defaultRepository.save(
      this.defaultRepository.create({ endpoint, status: RUNNING_STATUS }),
    );
    return run.id;
  }

  async finish(runId: number, patch: SyncRunPatch, manager?: EntityManager): Promise<void> {
    await this.repositoryFor(manager).update(runId, {
      status: patch.status,
      finished_at: new Date(),
      items_count: patch.itemsCount ?? null,
      payload_hash: patch.payloadHash ?? null,
      error: patch.error ?? null,
    });
  }

  async findLastSuccessHash(endpoint: string): Promise<string | null> {
    const lastSuccessfulRun = await this.defaultRepository.findOne({
      where: { endpoint, status: SUCCESS_STATUS },
      order: { started_at: 'DESC' },
    });
    return lastSuccessfulRun?.payload_hash ?? null;
  }

  private repositoryFor(manager?: EntityManager): Repository<SyncRun> {
    return manager ? manager.getRepository(SyncRun) : this.defaultRepository;
  }
}
