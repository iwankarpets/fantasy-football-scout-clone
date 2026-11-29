import { z } from 'zod';
import { defineEvent } from '../envelope';
import { REPORT_READY } from './events';

/** Разбор тура сохранён и готов к рассылке. Сам отчёт не передаётся: получатель запрашивает его у Analytics. */
export const ReportReadyV1 = defineEvent(
  REPORT_READY,
  1,
  z.object({
    gameweek_number: z.number().int().positive(),
    report_id: z.number().int().positive(),
  }),
);
