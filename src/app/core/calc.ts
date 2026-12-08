import { ActCount, Activity, AppState, Closing, DayLog, DayPoint, ItemStat, Kid, MonthRow, MonthSummary, RoutineItem } from './models';
import { weekday, ymd } from './date-utils';

export const logKey = (kidId: string, d: string) => `${kidId}|${d}`;
export const getLog = (s: AppState, kidId: string, d: string): DayLog =>
  s.log[logKey(kidId, d)] ?? { r: {}, a: {} };

export const itemsOfDay = (k: Kid, d: string): RoutineItem[] =>
  k.r.filter((i) => i.d.includes(weekday(d))).sort((a, b) => a.h.localeCompare(b.h));

/** Retorna [ganhos, descontos] de um dia. */
export function amounts(l: DayLog, acts: Activity[]): [number, number] {
  let earn = 0, pen = 0;
  for (const a of acts) {
    const c = l.a[a.id] ?? 0;
    if (a.t === 'p') earn += c * a.v; else pen += c * a.v;
  }
  return [earn, pen];
}

export function summarizeMonth(s: AppState, k: Kid, m: string, today: string): MonthSummary {
  const [y, mo] = m.split('-').map(Number);
  const days = new Date(y, mo, 0).getDate();
  const rows: MonthRow[] = [];
  const series: DayPoint[] = [];
  let cum = 0;
  const cnt: Record<string, number> = {};
  let P = 0, D = 0, E = 0, X = 0, B = 0, full = 0;
  for (let i = 1; i <= days; i++) {
    const d = `${m}-${String(i).padStart(2, '0')}`;
    const it = itemsOfDay(k, d);
    const l = getLog(s, k.id, d);
    const done = it.filter((x) => l.r[x.id]).length;
    const [e, p] = amounts(l, s.acts);
    const past = d <= today;
    if (past) {
      P += it.length; D += done;
      if (it.length && done === it.length) { B += s.bonus; full++; }
    }
    const dayBonus = past && it.length && done === it.length ? s.bonus : 0;
    cum += e + dayBonus - p;
    series.push({
      d, future: !past,
      pct: past && it.length ? Math.round((done / it.length) * 100) : null,
      cum: !past && !e && !p ? null : cum,
    });
    E += e; X += p;
    for (const a in l.a) cnt[a] = (cnt[a] ?? 0) + l.a[a];
    if ((past && it.length) || e || p || done) rows.push({ d, pl: it.length, done, e, p });
  }
  return { series, rows, P, D, E, X, B, full, cnt, pct: P ? Math.round((D / P) * 100) : 0, net: E + B - X };
}

/** Dias seguidos com 100% da rotina (dias sem tarefas planejadas não quebram; o dia de hoje em andamento também não). */
export const STREAK_LOOKBACK = 90;

export function currentStreak(s: AppState, k: Kid, today: string): number {
  return streakInfo(s, k, today).n;
}

/** `capped` = chegou ao limite de histórico carregado (mostrar "N+"). */
export function streakInfo(s: AppState, k: Kid, today: string): { n: number; capped: boolean } {
  let n = 0;
  let capped = true;
  const base = new Date(today + 'T12:00:00');
  for (let i = 0; i < STREAK_LOOKBACK; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - i);
    const d = ymd(dt);
    const it = itemsOfDay(k, d);
    if (!it.length) continue;
    const l = getLog(s, k.id, d);
    if (it.every((x) => l.r[x.id])) n++;
    else if (i === 0) continue;
    else { capped = false; break; }
  }
  return { n, capped: capped && n > 0 };
}

/** Cumprimento de cada tarefa da rotina no mês (até hoje), da pior para a melhor. */
export function itemStats(s: AppState, k: Kid, m: string, today: string): ItemStat[] {
  const [y, mo] = m.split('-').map(Number);
  const days = new Date(y, mo, 0).getDate();
  const stats = k.r.map((i) => ({ id: i.id, h: i.h, n: i.n, planned: 0, done: 0, pct: 0 }));
  for (let day = 1; day <= days; day++) {
    const d = `${m}-${String(day).padStart(2, '0')}`;
    if (d > today) break;
    const wd = weekday(d);
    const l = getLog(s, k.id, d);
    for (const st of stats) {
      const item = k.r.find((x) => x.id === st.id)!;
      if (!item.d.includes(wd)) continue;
      st.planned++;
      if (l.r[st.id]) st.done++;
    }
  }
  return stats
    .filter((x) => x.planned > 0)
    .map((x) => ({ ...x, pct: Math.round((x.done / x.planned) * 100) }))
    .sort((a, b) => a.pct - b.pct || a.h.localeCompare(b.h));
}

export const closingKey = (kidId: string, month: string) => `${kidId}|${month}`;

/** Resultado do mês: usa o fechamento (imutável) quando existe; senão calcula. */
export function resolveMonth(s: AppState, k: Kid, m: string, today: string): { m: MonthSummary; closed: Closing | null } {
  const c = s.closings[closingKey(k.id, m)] ?? null;
  return c ? { m: c.summary, closed: c } : { m: summarizeMonth(s, k, m, today), closed: null };
}

export function actCounts(acts: Activity[], m: MonthSummary): ActCount[] {
  return acts.filter((a) => m.cnt[a.id]).map((a) => ({ id: a.id, n: a.n, t: a.t, v: a.v, count: m.cnt[a.id] }));
}

/** Educação financeira: percentuais do saldo do mês separados para investir e para o dízimo. */
export const INVEST_PCT = 20;
export const TITHE_PCT = 10;

export interface Split { invest: number; tithe: number; free: number }

/** Divide o saldo do mês (centavos). Saldo zero ou negativo não separa nada. O que sobra de arredondamento fica livre. */
export function splitNet(net: number): Split {
  if (net <= 0) return { invest: 0, tithe: 0, free: Math.max(net, 0) };
  const invest = Math.round((net * INVEST_PCT) / 100);
  const tithe = Math.round((net * TITHE_PCT) / 100);
  return { invest, tithe, free: net - invest - tithe };
}

/** Livro-caixa do filho: saldo dos meses fechados menos pagamentos, e quanto já foi separado para investir e dizimar. */
export function ledger(s: AppState, kidId: string): { closedNet: number; paid: number; due: number; invest: number; tithe: number; free: number } {
  const closed = Object.values(s.closings).filter((c) => c.kidId === kidId);
  const closedNet = closed.reduce((t, c) => t + c.summary.net, 0);
  const paid = s.payments.filter((p) => p.kidId === kidId).reduce((t, p) => t + p.amount, 0);
  const parts = closed.map((c) => splitNet(c.summary.net));
  return {
    closedNet, paid, due: closedNet - paid,
    invest: parts.reduce((t, x) => t + x.invest, 0),
    tithe: parts.reduce((t, x) => t + x.tithe, 0),
    free: parts.reduce((t, x) => t + x.free, 0),
  };
}

export const streakLabel = (i: { n: number; capped: boolean }) => `${i.n}${i.capped ? '+' : ''}`;
