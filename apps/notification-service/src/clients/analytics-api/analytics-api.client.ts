import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CompareResponse,
  PlayerSearchItem,
  PlayerTopResponse,
  StoredReport,
  TeamDifficultyItem,
  TopMetric,
  TopPosition,
} from './analytics-api.types';

// тот же заголовок, что у UserApiClient
export const INTERNAL_KEY_HEADER = 'x-internal-key';
const REQUEST_TIMEOUT_MS = 5000;

type Query = Record<string, string | number | undefined>;
type TopParams = {
  metric?: TopMetric;
  position?: TopPosition;
  limit?: number;
  gameweek?: number;
};

/** Сеть, таймаут или 5xx: сервис недоступен, можно ответить «попробуйте позже». */
export class AnalyticsUnavailableError extends Error {}
/** 4xx: запрос составлен неверно, это ошибка нашего кода. */
export class AnalyticsRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

@Injectable()
export class AnalyticsApiClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(config: ConfigService) {
    this.baseUrl = config.getOrThrow<string>('analyticsService.baseUrl');
    this.apiKey = config.getOrThrow<string>('internalApiKey');
  }

  search(q: string, limit?: number): Promise<PlayerSearchItem[]> {
    return this.get('/players/search', { q, limit });
  }

  playersByIds(ids: number[]): Promise<PlayerSearchItem[]> {
    return this.get('/players/by-ids', { ids: ids.join(',') });
  }

  top(params: TopParams): Promise<PlayerTopResponse> {
    return this.get('/players/top', params);
  }

  fixtureDifficulty(horizon?: number): Promise<TeamDifficultyItem[]> {
    return this.get('/fixtures/difficulty', { horizon });
  }

  latestReport(): Promise<StoredReport> {
    return this.get('/reports/latest');
  }

  compare(playerIds: number[]): Promise<CompareResponse> {
    return this.post('/compare', { player_ids: playerIds });
  }

  private get<T>(path: string, query: Query = {}): Promise<T> {
    return this.request<T>('GET', path, query);
  }

  private post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('POST', path, {}, body);
  }

  private async request<T>(method: string, path: string, query: Query, body?: unknown): Promise<T> {
    const url = new URL(path, this.baseUrl);
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined) {
        url.searchParams.set(k, String(v));
      }
    }

    const headers: Record<string, string> = {
      [INTERNAL_KEY_HEADER]: this.apiKey,
      accept: 'application/json',
    };
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (e) {
      throw new AnalyticsUnavailableError(`analytics unreachable: ${(e as Error).message}`);
    }

    if (res.status >= 500) {
      throw new AnalyticsUnavailableError(`analytics responded ${res.status}`);
    }
    if (!res.ok) {
      throw new AnalyticsRequestError(
        `analytics responded ${res.status}: ${await res.text()}`,
        res.status,
      );
    }
    return (await res.json()) as T;
  }
}
