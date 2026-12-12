import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

export const ApiAccessDenied = () =>
  ApiResponse({ status: 403, description: 'ACCESS_DENIED: invalid or missing x-internal-key' });

export const ApiUpstreamFailures = () =>
  applyDecorators(
    ApiResponse({
      status: 502,
      description: 'UPSTREAM_BAD_RESPONSE: FPL response format does not match the schema',
    }),
    ApiResponse({
      status: 503,
      description: 'UPSTREAM_UNAVAILABLE: FPL is unavailable after retries',
    }),
  );
