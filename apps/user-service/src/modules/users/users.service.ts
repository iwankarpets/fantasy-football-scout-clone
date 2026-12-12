import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { UserCreatedV1 } from '@app/contracts';
import { NotificationSettings } from '../../database/entities/notification-settings.entity';
import { User } from '../../database/entities/user.entity';
import { OutboxService } from '../../events/outbox/outbox.service';
import { SettingsRepository } from '../settings/settings.repository';
import { toSettingsData } from '../settings/settings.types';
import { StartUser } from './start-user.schema';
import { UsersRepository } from './users.repository';

export interface StartUserResult {
  user: User;
  settings: NotificationSettings | null;
  created: boolean;
}

const LANGUAGE_PREFIX_LENGTH = 2;

export const normalizeLanguageCode = (languageCode: string | null | undefined): string | null =>
  languageCode ? languageCode.slice(0, LANGUAGE_PREFIX_LENGTH).toLowerCase() : null;

@Injectable()
export class UsersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly usersRepository: UsersRepository,
    private readonly settingsRepository: SettingsRepository,
    private readonly outboxService: OutboxService,
  ) {}

  start(input: StartUser): Promise<StartUserResult> {
    return this.dataSource.transaction(async (manager) => {
      const { user, created } = await this.usersRepository.upsertByTelegramId(
        input.telegram_id,
        input.username ?? null,
        normalizeLanguageCode(input.language),
        manager,
      );

      if (!created) {
        const settings = await this.settingsRepository.find(user.id, manager);
        return { user, settings, created };
      }

      const settings = await this.createDefaultSettings(user, manager);
      return { user, settings, created };
    });
  }

  async getById(userId: string): Promise<User> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  private async createDefaultSettings(
    user: User,
    manager: EntityManager,
  ): Promise<NotificationSettings> {
    const settings = await this.settingsRepository.insertDefaults(user.id, manager);

    await this.outboxService.add(
      UserCreatedV1,
      {
        user_id: user.id,
        telegram_id: user.telegram_id,
        timezone: user.timezone,
        language: user.language,
        settings: toSettingsData(settings),
      },
      manager,
      { correlationId: randomUUID() },
    );
    return settings;
  }
}
