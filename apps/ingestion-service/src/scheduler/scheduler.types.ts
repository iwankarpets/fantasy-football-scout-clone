export interface ScheduledTaskInfo {
  queue: string;
  id: string;
  name: string;
  every?: number | null;
  pattern?: string | null;
  next: string | null;
}
