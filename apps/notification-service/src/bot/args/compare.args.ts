export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const MIN_NAME_LENGTH = 2;

export const COMPARE_USAGE =
  'Использование: /compare имя1 имя2 [имя3] [имя4]\n' +
  'Если имя из двух слов, разделяй игроков запятой.\n' +
  'Примеры: /compare салах сака палмер, /compare Bruno Fernandes, Saka';

export type ParsedCompareArgs = { ok: true; names: string[] } | { ok: false; problem: string };

const COMMA_SEPARATOR = ',';
const WHITESPACE_SEPARATOR = /\s+/;

function splitNames(raw: string): string[] {
  const separator = raw.includes(COMMA_SEPARATOR) ? COMMA_SEPARATOR : WHITESPACE_SEPARATOR;
  return raw
    .split(separator)
    .map((name) => name.trim())
    .filter(Boolean);
}

export function parseCompareNames(raw: string): ParsedCompareArgs {
  const names = splitNames(raw);

  if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) {
    return { ok: false, problem: `Нужно от ${MIN_PLAYERS} до ${MAX_PLAYERS} игроков.` };
  }
  if (names.some((name) => name.length < MIN_NAME_LENGTH)) {
    return { ok: false, problem: 'Каждое имя должно быть не короче двух символов.' };
  }
  return { ok: true, names };
}
