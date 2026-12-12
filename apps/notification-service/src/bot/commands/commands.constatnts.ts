export const SERVICE_UNAVAILABLE_MESSAGE =
  'The service is temporarily unavailable, please try again later.';

export const SETTINGS_CALLBACK_PATTERN = /^s:(t|r|q):(\w+)$/;

export const SETTINGS_ACTION_TYPE = {
  toggle: 't',
  reminder: 'r',
  quietHours: 'q',
} as const;

export const COMPARE_CALLBACK_PREFIX = 'cmp:';
export const COMPARE_CALLBACK_PATTERN = /^cmp:(\d+(?:-\d+){1,3})$/;

export const SUPPORTED_HORIZONS = [3, 5] as const;
export const DEFAULT_HORIZON = 3;

export const FIXTURES_USAGE = `Usage: /fixtures [${SUPPORTED_HORIZONS.join('|')}]. Defaults to ${DEFAULT_HORIZON} gameweeks.`;

export const REPORT_NOT_READY_TEXT =
  'The gameweek analysis is not ready yet, please try again later.';

export const HTTP_STATUS_NOT_FOUND = 404;
