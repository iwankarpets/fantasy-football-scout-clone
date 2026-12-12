import { SyncRunStatus } from '../../database/entities/sync-run.entity';

export interface SyncRunPatch {
  status: SyncRunStatus;
  itemsCount?: number;
  payloadHash?: string;
  error?: string;
}
