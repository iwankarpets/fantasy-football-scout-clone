import { ComparePlayer, CompareResponse } from '../../clients/analytics-api/analytics-api.types';
import { cut, escapeHtml } from './text';

const LABEL_W = 7;
const COL_W = 8; // 4 игрока: 7 + 1 + 4*8 = 40 символов, влезает в экран телефона

function line(label: string, cells: string[]): string {
  return (label.padEnd(LABEL_W) + ' ' + cells.map((c) => c.padEnd(COL_W)).join('')).trimEnd();
}

/** Лидер строки помечается *; если все значения равны, пометок нет. */
function numericRow(
  label: string,
  players: ComparePlayer[],
  get: (p: ComparePlayer) => number | null | undefined,
  fmt: (v: number) => string,
  better?: 'high' | 'low',
): string {
  const values = players.map((p) => get(p) ?? null);
  const present = values.filter((v): v is number => v !== null);

  let best: number | null = null;
  if (better && present.length >= 2 && Math.max(...present) !== Math.min(...present)) {
    best = better === 'high' ? Math.max(...present) : Math.min(...present);
  }

  return line(
    label,
    values.map((v) => (v === null ? '-' : fmt(v) + (best !== null && v === best ? '*' : ''))),
  );
}

function statusText(status: string): string {
  if (status === 'a') {
    return 'ok';
  }
  if (status === 'd') {
    return '?';
  }
  if (['i', 's', 'u'].includes(status)) {
    return 'X';
  }
  return status;
}

const f2 = (v: number) => v.toFixed(2);

export function formatCompare(res: CompareResponse): string {
  const ps = res.players;
  const rows = [
    line(
      '',
      ps.map((p) => cut(p.web_name, 7)),
    ),
    line(
      'Ком',
      ps.map((p) => p.team_short_name),
    ),
    line(
      'Поз.',
      ps.map((p) => p.position),
    ),
    numericRow(
      'Цена',
      ps,
      (p) => p.now_cost / 10,
      (v) => v.toFixed(1),
    ),
    line(
      'Статус',
      ps.map((p) => statusText(p.status)),
    ),
    numericRow('Рейт.', ps, (p) => p.metrics?.score, f2, 'high'),
    numericRow(
      'Ранг',
      ps,
      (p) => p.metrics?.position_rank,
      (v) => `#${v}`,
      'low',
    ),
    numericRow('Форма3', ps, (p) => p.metrics?.form_3, f2, 'high'),
    numericRow('Форма5', ps, (p) => p.metrics?.form_5, f2, 'high'),
    numericRow(
      'Минуты',
      ps,
      (p) => p.metrics?.minutes_reliability,
      (v) => `${Math.round(v * 100)}%`,
      'high',
    ),
    numericRow('Оч/млн', ps, (p) => p.metrics?.points_per_million, f2, 'high'),
    numericRow('xGI/90', ps, (p) => p.metrics?.xgi_per90_5, f2, 'high'),
    numericRow(
      'Влад.',
      ps,
      (p) => p.metrics?.ownership_trend,
      (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`,
    ),
    numericRow('Слож.3', ps, (p) => p.fixtures.difficulty_3, f2, 'low'),
    numericRow('Слож.5', ps, (p) => p.fixtures.difficulty_5, f2, 'low'),
    line(
      'Туры3',
      ps.map(
        (p) =>
          [p.fixtures.has_double_3 ? 'DGW' : '', p.fixtures.has_blank_3 ? 'BGW' : '']
            .filter(Boolean)
            .join(' ') || '-',
      ),
    ),
  ];

  const title =
    res.gameweek === null
      ? 'Сравнение игроков'
      : `Сравнение игроков, по итогам тура ${res.gameweek}`;
  const notes = ['* лидер в строке. Слож.: 1 легко, 5 тяжело. Статус: ? сомнителен, X не сыграет.'];
  if (res.mixed_positions) {
    notes.unshift(
      'Игроки с разных позиций: опирайся на строку «Ранг» (место среди своей позиции).',
    );
  }
  if (ps.some((p) => p.metrics === null)) {
    notes.push('Для части игроков метрики ещё не рассчитаны.');
  }

  return `<b>${escapeHtml(title)}</b>\n<pre>${escapeHtml(rows.join('\n'))}</pre>\n${escapeHtml(notes.join('\n'))}`;
}
