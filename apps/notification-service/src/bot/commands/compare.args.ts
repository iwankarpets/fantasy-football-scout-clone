export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

export const COMPARE_USAGE =
  'Использование: /compare имя1 имя2 [имя3] [имя4]\n' +
  'Если имя из двух слов, разделяй игроков запятой.\n' +
  'Примеры: /compare салах сака палмер, /compare Bruno Fernandes, Saka';

export type ParsedCompareArgs = { ok: true; names: string[] } | { ok: false; problem: string };

/** Через запятую, если она есть; иначе через пробелы. */
export function parseCompareNames(raw: string): ParsedCompareArgs {
  const parts = (raw.includes(',') ? raw.split(',') : raw.split(/\s+/))
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length < MIN_PLAYERS || parts.length > MAX_PLAYERS) {
    return { ok: false, problem: `Нужно от ${MIN_PLAYERS} до ${MAX_PLAYERS} игроков.` };
  }
  if (parts.some((p) => p.length < 2)) {
    return { ok: false, problem: 'Каждое имя должно быть не короче двух символов.' };
  }
  return { ok: true, names: parts };
}
