import { createHash } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import {
  AppException,
  UpstreamBadResponseException,
  UpstreamUnavailableException,
} from '@app/common';
import { ApiFplElementSummary, elementSummarySchema } from './schemas/element-summary.schema';
import { ApiFplFixture, fixturesSchema } from './schemas/fixtures.schema';
import { BootstrapStatic, bootstrapStaticSchema } from './schemas/bootstrap-static.schema';

export interface FplResponse<T> {
  data: T;
  hash: string;
}

interface RawResponse {
  text: string;
  hash: string;
}

const UPSTREAM_SERVICE_NAME = 'FPL API';
const MAX_ATTEMPTS = 4;
const REQUEST_TIMEOUT_MS = 15_000;
const BACKOFF_BASE_MS = 1_000;
const MAX_ISSUES_IN_ERROR_MESSAGE = 5;
const REQUEST_HEADERS = { 'User-Agent': 'fantasy-scout/1.0', Accept: 'application/json' };

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

const isRetryableStatus = (status: number): boolean => status === 429 || status >= 500;

const backoffDelayMs = (attempt: number): number => BACKOFF_BASE_MS * 2 ** (attempt - 1);

const formatIssues = (issues: readonly z.ZodIssue[]): string =>
  issues
    .slice(0, MAX_ISSUES_IN_ERROR_MESSAGE)
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');

function parseJson(resourceName: string, text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new UpstreamBadResponseException(
      UPSTREAM_SERVICE_NAME,
      `${resourceName}: response is not valid JSON`,
      cause,
    );
  }
}

function validateAgainstSchema<T>(resourceName: string, json: unknown, schema: z.ZodType<T>): T {
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new UpstreamBadResponseException(
      UPSTREAM_SERVICE_NAME,
      `${resourceName}: unexpected format (${formatIssues(result.error.issues)})`,
    );
  }
  return result.data;
}

@Injectable()
export class FplApiClient {
  private readonly logger = new Logger(FplApiClient.name);
  private readonly baseUrl: string;
  readonly requestDelayMs: number;

  constructor(configService: ConfigService) {
    this.baseUrl = configService.getOrThrow<string>('fpl.baseUrl');
    this.requestDelayMs = configService.getOrThrow<number>('fpl.requestDelayMs');
  }

  getBootstrapStatic(): Promise<FplResponse<BootstrapStatic>> {
    return this.fetchAndParse('/bootstrap-static/', 'bootstrap-static', bootstrapStaticSchema);
  }

  getFixtures(): Promise<FplResponse<ApiFplFixture[]>> {
    return this.fetchAndParse('/fixtures/', 'fixtures', fixturesSchema);
  }

  getElementSummary(playerId: number): Promise<FplResponse<ApiFplElementSummary>> {
    return this.fetchAndParse(
      `/element-summary/${playerId}/`,
      `element-summary/${playerId}`,
      elementSummarySchema,
    );
  }

  private async fetchAndParse<T>(
    path: string,
    resourceName: string,
    schema: z.ZodType<T>,
  ): Promise<FplResponse<T>> {
    const { text, hash } = await this.fetchTextWithRetries(path);
    const data = validateAgainstSchema(resourceName, parseJson(resourceName, text), schema);
    return { data, hash };
  }

  private async fetchTextWithRetries(path: string): Promise<RawResponse> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        return await this.requestOnce(path);
      } catch (error) {
        if (error instanceof AppException) {
          throw error;
        }
        lastError = error;
      }

      if (attempt < MAX_ATTEMPTS) {
        await this.waitBeforeRetry(path, attempt);
      }
    }

    throw new UpstreamUnavailableException(UPSTREAM_SERVICE_NAME, lastError);
  }

  private async requestOnce(path: string): Promise<RawResponse> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      headers: REQUEST_HEADERS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (response.ok) {
      const text = await response.text();
      return { text, hash: sha256(text) };
    }

    if (!isRetryableStatus(response.status)) {
      throw new UpstreamBadResponseException(
        UPSTREAM_SERVICE_NAME,
        `GET ${path}: HTTP ${response.status}`,
      );
    }
    throw new Error(`HTTP ${response.status}`);
  }

  private async waitBeforeRetry(path: string, failedAttempt: number): Promise<void> {
    const delayMs = backoffDelayMs(failedAttempt);
    this.logger.warn(
      `GET ${path}: attempt ${failedAttempt}/${MAX_ATTEMPTS} failed, retrying in ${delayMs} ms`,
    );
    await sleep(delayMs);
  }
}
