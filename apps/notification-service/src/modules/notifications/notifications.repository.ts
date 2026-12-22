import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

@Injectable()
export class NotificationsRepository {
  async createForWatchers(
    p: {
      playerId: number;
      type: 'player_status' | 'player_price';
      settingColumn: 'notify_injuries' | 'notify_price';
      eventId: string;
      payload: Record<string, unknown>;
    },
    manager: EntityManager,
  ): Promise<number> {
    const rows: unknown[] = await manager.query(
      `INSERT INTO notifications (user_id, type, dedup_key, payload)
   SELECT r.user_id, $2::varchar,
          r.user_id::text || ':' || $2::text || ':' || $3::text,
          $4::jsonb
     FROM watch_refs w
     JOIN recipients r ON r.user_id = w.user_id
    WHERE w.player_id = $1
      AND r.is_active = true
      AND r.${p.settingColumn} = true
   ON CONFLICT (dedup_key) DO NOTHING
   RETURNING id`,
      [p.playerId, p.type, p.eventId, JSON.stringify(p.payload)],
    );
    return rows.length;
  }

  async createDeadlineReminders(
    params: {
      gameweek: number;
      hoursLeft: number;
      payload: Record<string, unknown>;
      injuriesByUser: Record<string, unknown[]>;
    },
    manager: EntityManager,
  ): Promise<number> {
    const rows: unknown[] = await manager.query(
      `INSERT INTO notifications (user_id, type, dedup_key, payload)
       SELECT r.user_id,
              'deadline'::varchar,
              r.user_id::text || ':deadline:' || $1::int::text || ':' || $2::int::text,
              $3::jsonb || jsonb_build_object(
                'injuries', COALESCE($4::jsonb -> r.user_id::text, '[]'::jsonb)
              )
         FROM recipients r
        WHERE r.is_active = true
          AND $2::int = ANY(r.deadline_reminder_hours)
       ON CONFLICT (dedup_key) DO NOTHING
       RETURNING id`,
      [
        params.gameweek,
        params.hoursLeft,
        JSON.stringify(params.payload),
        JSON.stringify(params.injuriesByUser),
      ],
    );
    return rows.length;
  }

  async createReportNotifications(
    p: { gameweek: number; payload: Record<string, unknown> },
    manager: EntityManager,
  ): Promise<number> {
    const rows: unknown[] = await manager.query(
      `INSERT INTO notifications (user_id, type, dedup_key, payload)
     SELECT r.user_id,
            'report'::varchar,
            r.user_id::text || ':report:' || $1::int::text,
            $2::jsonb
       FROM recipients r
      WHERE r.is_active = true
        AND r.notify_report = true
     ON CONFLICT (dedup_key) DO NOTHING
     RETURNING id`,
      [p.gameweek, JSON.stringify(p.payload)],
    );
    return rows.length;
  }

  async findInjuryAudience(
    manager: EntityManager,
  ): Promise<{ user_id: string; player_ids: number[] }[]> {
    const rows: { user_id: string; player_ids: (number | string)[] }[] = await manager.query(
      `SELECT r.user_id,
              COALESCE(array_agg(w.player_id) FILTER (WHERE w.player_id IS NOT NULL), '{}') AS player_ids
         FROM recipients r
         LEFT JOIN watch_refs w ON w.user_id = r.user_id
        WHERE r.is_active = true
          AND r.notify_injuries = true
        GROUP BY r.user_id`,
    );
    return rows.map((row) => ({ user_id: row.user_id, player_ids: row.player_ids.map(Number) }));
  }
}
