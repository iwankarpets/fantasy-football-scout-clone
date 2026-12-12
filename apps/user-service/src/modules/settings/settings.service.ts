import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { UserSettingsChangedV1 } from '@app/contracts';
import { OutboxService } from '../../events/outbox/outbox.service';
import { NotificationSettings } from '../../database/entities/notification-settings.entity';
import { UpdateSettingsInput } from './settings.schema';
import { SettingsRepository, UserProfile } from './settings.repository';
import { SettingsData, toSettingsData } from './settings.types';

export type SettingsView = SettingsData & { timezone: string; language: string };

const hasUnpairedQuietHours = (settings: NotificationSettings): boolean =>
  (settings.quiet_from === null) !== (settings.quiet_to === null);

const toSettingsView = (
  settings: NotificationSettings,
  profile: UserProfile,
  profilePatch: Partial<UserProfile> = {},
): SettingsView => ({
  ...toSettingsData(settings),
  timezone: profilePatch.timezone ?? profile.timezone,
  language: profilePatch.language ?? profile.language,
});

@Injectable()
export class SettingsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly settingsRepository: SettingsRepository,
    private readonly outboxService: OutboxService,
  ) {}

  async get(userId: string): Promise<SettingsView> {
    const profile = await this.settingsRepository.findProfile(userId);
    const settings = await this.settingsRepository.find(userId);
    if (!profile || !settings) {
      throw new NotFoundException('User not found');
    }
    return toSettingsView(settings, profile);
  }

  update(userId: string, input: UpdateSettingsInput): Promise<SettingsView> {
    const { timezone, language, ...settingsPatch } = input;

    return this.dataSource.transaction(async (manager) => {
      const profile = await this.settingsRepository.findProfileForUpdate(userId, manager);
      if (!profile) {
        throw new NotFoundException('User not found');
      }

      await this.settingsRepository.updateProfile(userId, { timezone, language }, manager);

      const settings = await this.settingsRepository.patch(userId, settingsPatch, manager);
      if (!settings) {
        throw new NotFoundException('Settings not found');
      }
      if (hasUnpairedQuietHours(settings)) {
        throw new BadRequestException('quiet_from and quiet_to must be set together');
      }

      const view = toSettingsView(settings, profile, { timezone, language });
      await this.outboxService.add(UserSettingsChangedV1, { user_id: userId, ...view }, manager, {
        correlationId: randomUUID(),
      });
      return view;
    });
  }
}
