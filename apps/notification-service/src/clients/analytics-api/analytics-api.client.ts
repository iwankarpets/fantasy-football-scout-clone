import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CompareResponse,
  PlayerInjuryItem,
  PlayerSearchItem,
  PlayerTopResponse,
  StoredReport,
  TeamDifficultyItem,
  TopMetric,
  TopPosition,
} from './analytics-api.types';

export const INTERNAL_KEY_HEADER = 'x-internal-key';

const REQUEST_TIMEOUT_MS = 5000;
const SERVER_ERROR_MIN_STATUS = 500;
export const HTTP_STATUS_NOT_FOUND = 404;

type HttpMethod = 'GET' | 'POST';
type QueryParams = Record<string, string | number | undefined>;

type TopQueryParams = {
  metric?: TopMetric;
  position?: TopPosition;
  limit?: number;
  gameweek?: number;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
export class AnalyticsUnavailableError extends Error {
  readonly name = 'AnalyticsUnavailableError';
}

export class AnalyticsRequestError extends Error {
  readonly name = 'AnalyticsRequestError';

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
  private readonly internalApiKey: string;

  constructor(configService: ConfigService) {
    this.baseUrl = configService.getOrThrow<string>('analyticsService.baseUrl');
    this.internalApiKey = configService.getOrThrow<string>('internalApiKey');
  }

  search(searchQuery: string, limit?: number): Promise<PlayerSearchItem[]> {
    return this.get('/players/search', { q: searchQuery, limit });
  }

  playersByIds(playerIds: number[]): Promise<PlayerSearchItem[]> {
    return this.get('/players/by-ids', { ids: playerIds.join(',') });
  }

  top(topQueryParams: TopQueryParams): Promise<PlayerTopResponse> {
    return this.get('/players/top', topQueryParams);
  }

  fixtureDifficulty(horizon?: number): Promise<TeamDifficultyItem[]> {
    return this.get('/fixtures/difficulty', { horizon });
  }

  latestReport(): Promise<StoredReport> {
    return this.get('/reports/latest');
  }

  reportByGameweek(gameweek: number): Promise<StoredReport> {
    return this.get(`/reports/${gameweek}`);
  }

  compare(playerIds: number[]): Promise<CompareResponse> {
    return this.post('/compare', { player_ids: playerIds });
  }

  playerInjuries(playerIds: number[], minOwnership?: number): Promise<PlayerInjuryItem[]> {
    return this.get('/players/injuries', {
      ids: playerIds.join(','),
      min_ownership: minOwnership,
    });
  }

  private get<T>(path: string, queryParams: QueryParams = {}): Promise<T> {
    return this.sendRequest<T>('GET', path, queryParams);
  }

  private post<T>(path: string, requestBody: unknown): Promise<T> {
    return this.sendRequest<T>('POST', path, {}, requestBody);
  }

  private buildUrl(path: string, queryParams: QueryParams): URL {
    const requestUrl = new URL(path, this.baseUrl);
    for (const [paramName, paramValue] of Object.entries(queryParams)) {
      if (paramValue !== undefined) {
        requestUrl.searchParams.set(paramName, String(paramValue));
      }
    }
    return requestUrl;
  }

  private buildHeaders(hasBody: boolean): Record<string, string> {
    const requestHeaders: Record<string, string> = {
      [INTERNAL_KEY_HEADER]: this.internalApiKey,
      accept: 'application/json',
    };
    if (hasBody) {
      requestHeaders['content-type'] = 'application/json';
    }
    return requestHeaders;
  }

  private async sendRequest<T>(
    method: HttpMethod,
    path: string,
    queryParams: QueryParams,
    requestBody?: unknown,
  ): Promise<T> {
    const hasBody = requestBody !== undefined;

    let response: Response;
    try {
      response = await fetch(this.buildUrl(path, queryParams), {
        method,
        headers: this.buildHeaders(hasBody),
        body: hasBody ? JSON.stringify(requestBody) : undefined,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new AnalyticsUnavailableError(`analytics unreachable: ${getErrorMessage(error)}`);
    }

    if (response.status >= SERVER_ERROR_MIN_STATUS) {
      throw new AnalyticsUnavailableError(`analytics responded ${response.status}`);
    }
    if (!response.ok) {
      throw new AnalyticsRequestError(
        `analytics responded ${response.status}: ${await response.text()}`,
        response.status,
      );
    }
    return (await response.json()) as T;
  }
}
