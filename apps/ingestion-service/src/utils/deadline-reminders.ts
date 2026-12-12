export const REMINDER_THRESHOLD_HOURS = [24, 3] as const;

const SECONDS_PER_HOUR = 3600;

export function pickReminderThreshold(
  nowEpochSeconds: number,
  deadlineEpochSeconds: number,
  thresholdsHours: readonly number[] = REMINDER_THRESHOLD_HOURS,
): number | null {
  const hoursLeft = (deadlineEpochSeconds - nowEpochSeconds) / SECONDS_PER_HOUR;
  if (hoursLeft <= 0) {
    return null;
  }

  const reachedThresholds = thresholdsHours.filter((threshold) => hoursLeft <= threshold);
  return reachedThresholds.length > 0 ? Math.min(...reachedThresholds) : null;
}

export function deadlineDedupKey(
  gameweekId: number,
  deadlineEpochSeconds: number,
  thresholdHours: number,
): string {
  return `deadline:${gameweekId}:${deadlineEpochSeconds}:${thresholdHours}`;
}
