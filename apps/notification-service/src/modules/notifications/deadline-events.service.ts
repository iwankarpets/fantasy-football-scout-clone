import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ParsedEvent } from '@app/messaging';
import { GAMEWEEK_DEADLINE_APPROACHING } from '@app/contracts';
import { NotificationsRepository } from './notifications.repository';
import { AnalyticsApiClient } from '../../clients/analytics-api/analytics-api.client';
import { InjuryLine } from './message-formatter';

const INJURY_REMINDER_MAX_HOURS = 3;
const INJURY_MIN_OWNERSHIP = 15;
const INJURY_MAX_LINES = 8;

@Injectable()
export class DeadlineEventsService {
  private readonly logger = new Logger(DeadlineEventsService.name);

  constructor(
    private readonly notifications: NotificationsRepository,
    private readonly analytics: AnalyticsApiClient,
  ) {}

  async apply(event: ParsedEvent, manager: EntityManager): Promise<void> {
    if (event.type !== GAMEWEEK_DEADLINE_APPROACHING) {
      return;
    }
    const data = event.data;
    const injuriesByUser =
      data.hours_left <= INJURY_REMINDER_MAX_HOURS ? await this.collectInjuries(manager) : {};

    const created = await this.notifications.createDeadlineReminders(
      {
        gameweek: data.gameweek_number,
        hoursLeft: data.hours_left,
        payload: { ...data },
        injuriesByUser,
      },
      manager,
    );
    this.logger.log(
      `GW${data.gameweek_number} deadline ${data.hours_left}h: ${created} reminders queued`,
    );
  }

  private async collectInjuries(manager: EntityManager): Promise<Record<string, InjuryLine[]>> {
    const audience = await this.notifications.findInjuryAudience(manager);
    if (audience.length === 0) {
      return {};
    }

    const allPlayerIds = [...new Set(audience.flatMap((user) => user.player_ids))];
    let items;
    try {
      items = await this.analytics.playerInjuries(allPlayerIds, INJURY_MIN_OWNERSHIP);
    } catch (error) {
      this.logger.warn(
        `injuries block skipped: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {};
    }

    const result: Record<string, InjuryLine[]> = {};
    for (const { user_id, player_ids } of audience) {
      const watchedIds = new Set(player_ids);
      result[user_id] = items
        .filter((item) => watchedIds.has(item.id) || item.ownership_pct >= INJURY_MIN_OWNERSHIP)
        .map((item) => ({
          web_name: item.web_name,
          team_short_name: item.team_short_name,
          status: item.status,
          chance_next_round: item.chance_next_round,
          news: item.news,
          watched: watchedIds.has(item.id),
          ownership_pct: item.ownership_pct,
        }))
        .sort((a, b) => Number(b.watched) - Number(a.watched) || b.ownership_pct - a.ownership_pct)
        .slice(0, INJURY_MAX_LINES);
    }
    return result;
  }
}
