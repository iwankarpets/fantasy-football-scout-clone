import {
  ReportPlayer,
  ReportPosition,
  ReportTeamFixture,
  StoredReport,
} from '../../clients/analytics-api/analytics-api.types';
import { escapeHtml as e } from './text';

const POSITION_ORDER: ReportPosition[] = ['GKP', 'DEF', 'MID', 'FWD'];
const STATUS_TEXT: Record<string, string> = {
  d: 'сомнителен',
  i: 'травма',
  s: 'дисквалификация',
};

const price = (p: ReportPlayer): string => (p.now_cost / 10).toFixed(1);
const fixtureMark = (p: ReportPlayer): string => (p.next_matches > 1 ? ' x2' : '');
const base = (p: ReportPlayer): string =>
  `${e(p.web_name)} ${e(p.team_short_name)} ${price(p)}${fixtureMark(p)}`;
const num = (v: number | null, digits = 1): string => (v === null ? '-' : v.toFixed(digits));

function teams(list: ReportTeamFixture[]): string {
  return list.length === 0
    ? 'нет'
    : list.map((t) => `${e(t.team_short_name)} ${num(t.difficulty)}`).join(', ');
}

function utcStamp(iso: string): string {
  const d = new Date(iso).toISOString();
  return `${d.slice(8, 10)}.${d.slice(5, 7)} ${d.slice(11, 16)} UTC`;
}

export function formatReport(report: StoredReport): string {
  const r = report.payload;
  const out: string[] = [];

  out.push(`<b>Разбор тура ${r.gameweek}</b>`);
  const basis = r.metrics_gameweek === null ? '' : `Метрики по итогам тура ${r.metrics_gameweek}. `;
  out.push(e(`${basis}Подготовлен ${utcStamp(report.generated_at)}.`));

  out.push('\n<b>Кого брать</b>');
  for (const pos of POSITION_ORDER) {
    const list = r.picks[pos] ?? [];
    out.push(`${pos}: ${list.length === 0 ? 'нет подходящих' : list.map(base).join(', ')}`);
  }

  out.push('\n<b>Капитан</b>');
  if (r.captains.length === 0) {
    out.push('нет подходящих');
  }
  r.captains.forEach((p, i) => {
    out.push(`${i + 1}. ${base(p)} · форма ${num(p.form_5)} · сложность ${num(p.next_difficulty)}`);
  });

  out.push('\n<b>Дифференциалы</b> (владение ниже 10%)');
  if (r.differentials.length === 0) {
    out.push('нет подходящих');
  }
  for (const p of r.differentials) {
    out.push(`${base(p)} · влад. ${num(p.ownership_pct)}% · рейтинг ${num(p.score, 0)}`);
  }

  out.push('\n<b>Кого избегать</b>');
  if (r.avoid.length === 0) {
    out.push('популярных проблемных игроков нет');
  }
  for (const p of r.avoid) {
    out.push(
      `${e(p.web_name)} ${e(p.team_short_name)} · влад. ${num(p.ownership_pct)}% · ${e(STATUS_TEXT[p.status] ?? p.status)}`,
    );
  }

  out.push('\n<b>Календарь на 3 тура</b> (1 легко, 5 тяжело)');
  out.push(`Лёгкий: ${teams(r.fixtures.easiest)}`);
  out.push(`Тяжёлый: ${teams(r.fixtures.hardest)}`);
  if (r.fixtures.doubles.length > 0) {
    out.push(`Двойной тур: ${e(r.fixtures.doubles.join(', '))}`);
  }
  if (r.fixtures.blanks.length > 0) {
    out.push(`Есть тур без матча: ${e(r.fixtures.blanks.join(', '))}`);
  }

  out.push(
    '\nx2 двойной тур. Статусы и новости меняются: проверь список наблюдения перед дедлайном.',
  );
  return out.join('\n');
}
