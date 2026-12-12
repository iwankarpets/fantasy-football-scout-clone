export interface TableSpec {
  table: string;
  columns: string[];
  pk: string[];
  stampColumn?: string;
}

export interface SnapshotReadyData {
  gameweek_number: number | null;
  updated: readonly string[];
  sync_run_id: number;
}

export interface SyncScope {
  reference: boolean;
  history: boolean;
  fullHistory?: boolean;
}

export interface HistorySyncResult {
  rows: number;
  from: number | null;
  to: number | null;
}

export interface SyncResult {
  reference?: Record<string, number>;
  history?: HistorySyncResult;
  durationMs: number;
}
