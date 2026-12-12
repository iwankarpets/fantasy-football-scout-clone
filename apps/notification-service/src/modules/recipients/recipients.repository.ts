import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

export interface RecipientData {
  user_id: string;
  telegram_chat_id: number;
  timezone: string;
  language: string;
  deadline_reminder_hours: number[];
  notify_report: boolean;
  notify_injuries: boolean;
  notify_price: boolean;
  quiet_from: string | null;
  quiet_to: string | null;
}

@Injectable()
export class RecipientsRepository {
  async upsert(data: RecipientData, manager: EntityManager): Promise<void> {
    await manager.query(
      `INSERT INTO recipients
         (user_id, telegram_chat_id, timezone, language, deadline_reminder_hours,
          notify_report, notify_injuries, notify_price, quiet_from, quiet_to)
       VALUES ($1, $2, $3, $4, $5::int[], $6, $7, $8, $9, $10)
       ON CONFLICT (user_id) DO UPDATE SET
         timezone = EXCLUDED.timezone,
         language = EXCLUDED.language,
         deadline_reminder_hours = EXCLUDED.deadline_reminder_hours,
         notify_report = EXCLUDED.notify_report,
         notify_injuries = EXCLUDED.notify_injuries,
         notify_price = EXCLUDED.notify_price,
         quiet_from = EXCLUDED.quiet_from,
         quiet_to = EXCLUDED.quiet_to,
         updated_at = now()`,
      [
        data.user_id,
        data.telegram_chat_id,
        data.timezone,
        data.language,
        data.deadline_reminder_hours,
        data.notify_report,
        data.notify_injuries,
        data.notify_price,
        data.quiet_from,
        data.quiet_to,
      ],
    );
  }

  /** Возвращает число обновлённых строк (0: получателя ещё нет). */
  async updateSettings(
    data: Omit<RecipientData, 'telegram_chat_id'>,
    manager: EntityManager,
  ): Promise<number> {
    const res: [unknown[], number] = await manager.query(
      `UPDATE recipients SET
         timezone = $2, language = $3, deadline_reminder_hours = $4::int[],
         notify_report = $5, notify_injuries = $6, notify_price = $7,
         quiet_from = $8, quiet_to = $9, updated_at = now()
       WHERE user_id = $1`,
      [
        data.user_id,
        data.timezone,
        data.language,
        data.deadline_reminder_hours,
        data.notify_report,
        data.notify_injuries,
        data.notify_price,
        data.quiet_from,
        data.quiet_to,
      ],
    );
    return res[1];
  }
}
