export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const MIN_NAME_LENGTH = 2;

export const COMPARE_USAGE =
  'Usage: /compare name1 name2 [name3] [name4]\n' +
  'If the name consists of two words, separate the players with a comma.\n' +
  'Examples: /compare salah sake palmer, /compare Bruno Fernandes, Saka';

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
    return { ok: false, problem: `You need between ${MIN_PLAYERS} and ${MAX_PLAYERS} players.` };
  }
  if (names.some((name) => name.length < MIN_NAME_LENGTH)) {
    return { ok: false, problem: 'Each name must be at least two characters long.' };
  }
  return { ok: true, names };
}
