export interface PlayerStatusPayload {
  player_id: number;
  changed?: string[];
  new_status: string;
  chance_next_round: number | null;
  news: string | null;
}

export interface PlayerPricePayload {
  player_id: number;
  old_price: number;
  new_price: number;
}

export interface DeadlinePayload {
  gameweek_number: number;
  hours_left: number;
  deadline_at: string;
}

export interface InjuryLine {
  web_name: string;
  team_short_name: string;
  status: string;
  chance_next_round: number | null;
  news: string | null;
  watched: boolean;
  ownership_pct: number;
}

export interface DeadlinePayload {
  gameweek_number: number;
  hours_left: number;
  deadline_at: string;
  injuries?: InjuryLine[];
}

export type NotificationEvent =
  | { type: 'player_status'; payload: PlayerStatusPayload }
  | { type: 'player_price'; payload: PlayerPricePayload }
  | { type: 'deadline'; payload: DeadlinePayload };

const STATUS: Record<string, string> = {
  a: 'available',
  d: 'doubtful',
  i: 'injured',
  s: 'suspended',
  u: 'unavailable',
};

const KNOWN_TYPES = ['player_status', 'player_price', 'deadline'] as const;

const DEADLINE = 'deadline';
const PLAYER_STATUS = 'player_status';
const PLAYER_PRICE = 'player_price';

const NEWS_MAX_LENGTH = 60;
const OUT_STATUSES = ['i', 's', 'u'];

const truncate = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

function formatInjuryLine(line: InjuryLine): string {
  const mark = line.watched ? '★' : '•';
  const state = OUT_STATUSES.includes(line.status)
    ? 'out'
    : line.chance_next_round === null
      ? 'doubtful'
      : `${line.chance_next_round}%`;
  const news = line.news ? ` · ${truncate(line.news, NEWS_MAX_LENGTH)}` : '';
  return `${mark} ${line.web_name} ${line.team_short_name} · ${state}${news}`;
}

function formatInjuriesBlock(lines: InjuryLine[] = []): string {
  if (lines.length === 0) {
    return '';
  }
  const legend = lines.some((line) => line.watched) ? '\n★ = in your watchlist' : '';
  return `\n\nInjuries and doubts:\n${lines.map(formatInjuryLine).join('\n')}${legend}`;
}

export function toNotificationEvent(
  type: string,
  payload: Record<string, unknown>,
): NotificationEvent | null {
  if ((KNOWN_TYPES as readonly string[]).includes(type)) {
    return { type, payload } as unknown as NotificationEvent;
  }
  return null;
}

export function formatNotification(event: NotificationEvent, timezone = 'UTC'): string {
  if (event.type === DEADLINE) {
    return (
      `⏰ ${event.payload.hours_left}h left until Gameweek ${event.payload.gameweek_number} deadline.\n` +
      `Deadline: ${formatDeadline(event.payload.deadline_at, timezone)}` +
      formatInjuriesBlock(event.payload.injuries)
    );
  }

  if (event.type === PLAYER_STATUS) {
    const { payload } = event;
    const changed = payload.changed ?? ['status'];
    const status = STATUS[payload.new_status] ?? payload.new_status;
    const chance =
      payload.chance_next_round === null
        ? ''
        : `\nChance of playing next round: ${payload.chance_next_round}%`;
    const news = payload.news ? `\n${payload.news}` : '';
    const head = changed.includes('status')
      ? `⚠️ Player #${payload.player_id}: status changed to "${status}".`
      : `📰 Player #${payload.player_id}: new update.`;

    return `${head}${chance}${news}`;
  }

  if (event.type === PLAYER_PRICE) {
    const { payload } = event;
    const oldP = (payload.old_price / 10).toFixed(1);
    const newP = (payload.new_price / 10).toFixed(1);
    const arrow = payload.new_price > payload.old_price ? '📈' : '📉';

    return `${arrow} Player #${payload.player_id}: price ${oldP} → ${newP}`;
  }

  return 'New notification';
}

function formatDeadline(iso: string, timezone: string): string {
  const date = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  };
  try {
    return `${new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: timezone }).format(date)} (${timezone})`;
  } catch {
    return `${new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' }).format(date)} (UTC)`;
  }
}
