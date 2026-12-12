import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SettingsView, StartUserInput, StartUserResult } from './user-api.interfaces';
import { WatchlistChange, WatchlistItem } from '../analytics-api/analytics-api.types';

export type UpdateSettingsInput = Partial<SettingsView>;

const REQUEST_TIMEOUT_MS = 3000;
const INTERNAL_KEY_HEADER = 'x-internal-key';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface TelegramUserIdentity {
  id: number;
  username?: string;
  language_code?: string;
}

@Injectable()
export class UserApiClient {
  private readonly baseUrl: string;
  private readonly internalApiKey: string;

  constructor(configService: ConfigService) {
    this.baseUrl = configService.getOrThrow<string>('userService.baseUrl');
    this.internalApiKey = configService.getOrThrow<string>('internalApiKey');
  }

  start(startUserInput: StartUserInput): Promise<StartUserResult> {
    return this.sendRequest<StartUserResult>('POST', '/internal/users/start', startUserInput);
  }

  /** Resolves the internal user id for a Telegram user, creating the user if needed. */
  async resolveUserId(telegramUser: TelegramUserIdentity): Promise<string> {
    const { user } = await this.start({
      telegram_id: telegramUser.id,
      username: telegramUser.username ?? null,
      language: telegramUser.language_code ?? null,
    });
    return user.id;
  }

  getSettings(userId: string): Promise<SettingsView> {
    return this.sendRequest<SettingsView>('GET', `/internal/users/${userId}/settings`);
  }

  updateSettings(userId: string, settingsPatch: UpdateSettingsInput): Promise<SettingsView> {
    return this.sendRequest<SettingsView>(
      'PATCH',
      `/internal/users/${userId}/settings`,
      settingsPatch,
    );
  }

  getWatchlist(userId: string): Promise<WatchlistItem[]> {
    return this.sendRequest('GET', `/internal/users/${userId}/watchlist`);
  }

  addToWatchlist(userId: string, playerId: number): Promise<WatchlistChange> {
    return this.sendRequest('PUT', `/internal/users/${userId}/watchlist/${playerId}`);
  }

  removeFromWatchlist(userId: string, playerId: number): Promise<WatchlistChange> {
    return this.sendRequest('DELETE', `/internal/users/${userId}/watchlist/${playerId}`);
  }

  private async sendRequest<T>(
    method: HttpMethod,
    path: string,
    requestBody?: unknown,
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        [INTERNAL_KEY_HEADER]: this.internalApiKey,
      },
      body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`user-service responded ${response.status} on ${method} ${path}`);
    }
    return (await response.json()) as T;
  }
}

export { SettingsView };
