import { z } from 'zod';

const TIME_OF_DAY_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MIN_REMINDER_HOURS = 1;
const MAX_REMINDER_HOURS = 168;
const MAX_REMINDER_COUNT = 5;
const MIN_LANGUAGE_LENGTH = 2;
const MAX_LANGUAGE_LENGTH = 5;

const timeOfDay = z.string().regex(TIME_OF_DAY_PATTERN, 'expected HH:MM');

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

const uniqueDescending = (values: readonly number[]): number[] =>
  [...new Set(values)].sort((first, second) => second - first);

export const updateSettingsSchema = z
  .object({
    deadline_reminder_hours: z
      .array(z.number().int().min(MIN_REMINDER_HOURS).max(MAX_REMINDER_HOURS))
      .max(MAX_REMINDER_COUNT)
      .transform(uniqueDescending),
    notify_report: z.boolean(),
    notify_injuries: z.boolean(),
    notify_price: z.boolean(),
    quiet_from: timeOfDay.nullable(),
    quiet_to: timeOfDay.nullable(),
    timezone: z.string().refine(isValidTimezone, 'unknown timezone'),
    language: z.string().min(MIN_LANGUAGE_LENGTH).max(MAX_LANGUAGE_LENGTH),
  })
  .partial()
  .strict();

export type UpdateSettingsInput = z.output<typeof updateSettingsSchema>;
export type UpdateSettings = UpdateSettingsInput;
