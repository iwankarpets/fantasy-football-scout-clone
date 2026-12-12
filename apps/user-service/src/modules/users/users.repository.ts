import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { User } from '../../database/entities/user.entity';

type RawUser = Omit<User, 'telegram_id'> & { telegram_id: string; inserted: boolean };

export interface UpsertUserResult {
  user: User;
  created: boolean;
}

const DEFAULT_LANGUAGE = 'ru';

const UPSERT_USER_BY_TELEGRAM_ID_SQL = `
  INSERT INTO users (telegram_id, username, language)
  VALUES ($1, $2, COALESCE($3::varchar, '${DEFAULT_LANGUAGE}'))
  ON CONFLICT (telegram_id) DO UPDATE
    SET last_seen_at = now(),
        username     = COALESCE(EXCLUDED.username, users.username),
        is_active    = true
  RETURNING *, (xmax = 0) AS inserted`;

function toUserResult(rawUser: RawUser): UpsertUserResult {
  const { inserted, telegram_id: telegramId, ...columns } = rawUser;
  return { user: { ...columns, telegram_id: Number(telegramId) }, created: inserted };
}

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User)
    private readonly defaultRepository: Repository<User>,
  ) {}

  async upsertByTelegramId(
    telegramId: number,
    username: string | null,
    language: string | null,
    manager: EntityManager,
  ): Promise<UpsertUserResult> {
    const [rawUser]: RawUser[] = await manager.query(UPSERT_USER_BY_TELEGRAM_ID_SQL, [
      telegramId,
      username,
      language,
    ]);
    return toUserResult(rawUser);
  }

  findById(id: string): Promise<User | null> {
    return this.defaultRepository.findOneBy({ id });
  }
}
