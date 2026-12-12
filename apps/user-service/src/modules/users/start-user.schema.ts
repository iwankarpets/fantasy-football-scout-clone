import { z } from 'zod';

const MAX_USERNAME_LENGTH = 64;
const MIN_LANGUAGE_CODE_LENGTH = 2;
const MAX_LANGUAGE_CODE_LENGTH = 35;

export const startUserSchema = z.object({
  telegram_id: z.number().int().positive(),
  username: z.string().max(MAX_USERNAME_LENGTH).nullish(),
  language: z.string().min(MIN_LANGUAGE_CODE_LENGTH).max(MAX_LANGUAGE_CODE_LENGTH).nullish(),
});

export type StartUser = z.output<typeof startUserSchema>;
