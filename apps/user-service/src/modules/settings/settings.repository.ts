import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOptionsSelect, Repository } from 'typeorm';
import { NotificationSettings } from '../../database/entities/notification-settings.entity';
import { User } from '../../database/entities/user.entity';
import { SettingsData } from './settings.types';

export interface UserProfile {
  timezone: string;
  language: string;
}

interface ProfilePatch {
  timezone?: string;
  language?: string;
}

const PROFILE_COLUMNS: FindOptionsSelect<User> = {
  id: true,
  timezone: true,
  language: true,
};

const hasProfileChanges = (patch: ProfilePatch): boolean =>
  patch.timezone !== undefined || patch.language !== undefined;

@Injectable()
export class SettingsRepository {
  constructor(
    @InjectRepository(NotificationSettings)
    private readonly defaultSettingsRepository: Repository<NotificationSettings>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async insertDefaults(userId: string, manager: EntityManager): Promise<NotificationSettings> {
    const settingsRepository = manager.getRepository(NotificationSettings);
    await settingsRepository.insert({ user_id: userId });
    return settingsRepository.findOneByOrFail({ user_id: userId });
  }

  find(userId: string, manager?: EntityManager): Promise<NotificationSettings | null> {
    return this.settingsRepositoryFor(manager).findOneBy({ user_id: userId });
  }

  async patch(
    userId: string,
    patch: Partial<SettingsData>,
    manager: EntityManager,
  ): Promise<NotificationSettings | null> {
    const settingsRepository = manager.getRepository(NotificationSettings);
    const result = await settingsRepository.update(
      { user_id: userId },
      { ...patch, updated_at: new Date() },
    );
    if (!result.affected) {
      return null;
    }
    return settingsRepository.findOneBy({ user_id: userId });
  }

  findProfile(userId: string): Promise<UserProfile | null> {
    return this.usersRepository.findOne({ where: { id: userId }, select: PROFILE_COLUMNS });
  }

  findProfileForUpdate(userId: string, manager: EntityManager): Promise<UserProfile | null> {
    return manager.getRepository(User).findOne({
      where: { id: userId },
      select: PROFILE_COLUMNS,
      lock: { mode: 'pessimistic_write' },
    });
  }

  async updateProfile(userId: string, patch: ProfilePatch, manager: EntityManager): Promise<void> {
    if (!hasProfileChanges(patch)) {
      return;
    }
    await manager.getRepository(User).update({ id: userId }, patch);
  }

  private settingsRepositoryFor(manager?: EntityManager): Repository<NotificationSettings> {
    return manager ? manager.getRepository(NotificationSettings) : this.defaultSettingsRepository;
  }
}
