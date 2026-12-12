import { TopMetric, TopPosition } from '../../clients/analytics-api/analytics-api.types';

export const DEFAULT_TOP_LIMIT = 10;
export const MAX_TOP_LIMIT = 15;

const DEFAULT_TOP_METRIC: TopMetric = 'score';
const MIN_TOP_LIMIT = 1;

const POSITION_BY_ALIAS = new Map<string, TopPosition>([
  ['gkp', 'GKP'],
  ['gk', 'GKP'],
  ['вр', 'GKP'],
  ['def', 'DEF'],
  ['d', 'DEF'],
  ['защ', 'DEF'],
  ['mid', 'MID'],
  ['m', 'MID'],
  ['пз', 'MID'],
  ['fwd', 'FWD'],
  ['fw', 'FWD'],
  ['f', 'FWD'],
  ['нап', 'FWD'],
]);

const METRIC_BY_ALIAS = new Map<string, TopMetric>([
  ['score', 'score'],
  ['рейтинг', 'score'],
  ['form', 'form_5'],
  ['форма', 'form_5'],
  ['form5', 'form_5'],
  ['form3', 'form_3'],
  ['value', 'points_per_million'],
  ['ppm', 'points_per_million'],
  ['ценность', 'points_per_million'],
  ['xgi', 'xgi_per90_5'],
  ['minutes', 'minutes_reliability'],
  ['минуты', 'minutes_reliability'],
  ['ownership', 'ownership_trend'],
  ['own', 'ownership_trend'],
  ['владение', 'ownership_trend'],
]);

export const TOP_USAGE =
  'Использование: /top [метрика] [позиция] [число]\n' +
  'Метрики: score, form, form3, value, xgi, minutes, ownership\n' +
  'Позиции: gkp, def, mid, fwd\n' +
  'Примеры: /top, /top mid, /top form fwd 5';

export type ParsedTopArgs =
  | { ok: true; metric: TopMetric; position?: TopPosition; limit: number }
  | { ok: false; problem: string };

const tokenize = (raw: string): string[] => raw.toLowerCase().split(/\s+/).filter(Boolean);

const isNumberToken = (token: string): boolean => /^\d+$/.test(token);

const isValidLimit = (limit: number): boolean => limit >= MIN_TOP_LIMIT && limit <= MAX_TOP_LIMIT;

export function parseTopArgs(raw: string): ParsedTopArgs {
  let metric: TopMetric = DEFAULT_TOP_METRIC;
  let position: TopPosition | undefined;
  let limit = DEFAULT_TOP_LIMIT;

  for (const token of tokenize(raw)) {
    if (isNumberToken(token)) {
      const requestedLimit = Number(token);
      if (!isValidLimit(requestedLimit)) {
        return {
          ok: false,
          problem: `Количество игроков: от ${MIN_TOP_LIMIT} до ${MAX_TOP_LIMIT}.`,
        };
      }
      limit = requestedLimit;
      continue;
    }

    const matchedPosition = POSITION_BY_ALIAS.get(token);
    if (matchedPosition) {
      position = matchedPosition;
      continue;
    }

    const matchedMetric = METRIC_BY_ALIAS.get(token);
    if (matchedMetric) {
      metric = matchedMetric;
      continue;
    }

    return { ok: false, problem: `Не понял «${token}».` };
  }

  return { ok: true, metric, position, limit };
}
