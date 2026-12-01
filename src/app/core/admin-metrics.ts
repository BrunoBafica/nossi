/** Métricas do painel admin — funções puras (testáveis). Valores em centavos. */

export interface AMember { uid: string; n: string; e: string; owner: boolean }
export interface AHousehold {
  id: string; name: string; ownerUid: string; members: AMember[]; createdAt: number;
  status: 'active' | 'suspended'; note: string;
}
export interface AKid { hid: string; id: string; n: string; c: string; routines: number }
export interface ALog { hid: string; kidId: string; date: string; done: number; acts: number; updatedAt: number }
export interface AClosing { hid: string; kidId: string; month: string; net: number; pct: number; closedAt: number }
export interface APayment { hid: string; kidId: string; amount: number; date: string; createdAt: number }
export interface AInvite { email: string; hid: string; familyName: string; createdAt: number; expiresAt: number }
export interface AAudit { id: string; by: string; byEmail: string; action: string; target: string; detail: string; at: number }

export interface AdminData {
  households: AHousehold[]; kids: AKid[]; logs: ALog[]; closings: AClosing[]; payments: APayment[];
  invites: AInvite[]; audit: AAudit[]; loadedAt: number;
}

export type Health = 'new' | 'active' | 'idle' | 'dormant' | 'empty';
export const HEALTH_LABEL: Record<Health, string> = {
  new: 'Nova', active: 'Ativa', idle: 'Parada', dormant: 'Inativa', empty: 'Sem filhos',
};
const DAY = 86400000;

export interface FamilyRow {
  id: string; name: string; ownerName: string; ownerEmail: string; members: number; kids: number;
  lastActivity: number | null; logs30: number; createdAt: number; status: 'active' | 'suspended'; note: string;
  paid: number; closedNet: number; health: Health;
}

export function familyRows(d: AdminData, now: number): FamilyRow[] {
  const kidsBy = new Map<string, number>(), lastBy = new Map<string, number>(), logs30 = new Map<string, number>();
  const closedBy = new Map<string, number>(), paidBy = new Map<string, number>();
  for (const k of d.kids) kidsBy.set(k.hid, (kidsBy.get(k.hid) ?? 0) + 1);
  for (const l of d.logs) {
    lastBy.set(l.hid, Math.max(lastBy.get(l.hid) ?? 0, l.updatedAt));
    if (now - l.updatedAt <= 30 * DAY) logs30.set(l.hid, (logs30.get(l.hid) ?? 0) + 1);
  }
  for (const c of d.closings) closedBy.set(c.hid, (closedBy.get(c.hid) ?? 0) + c.net);
  for (const p of d.payments) paidBy.set(p.hid, (paidBy.get(p.hid) ?? 0) + p.amount);

  return d.households.map((h) => {
    const owner = h.members.find((m) => m.owner) ?? h.members[0];
    const kids = kidsBy.get(h.id) ?? 0, last = lastBy.get(h.id) ?? null;
    let health: Health;
    if (kids === 0) health = 'empty';
    else if (now - h.createdAt < 7 * DAY && !last) health = 'new';
    else if (last && now - last <= 7 * DAY) health = 'active';
    else if (last && now - last <= 30 * DAY) health = 'idle';
    else health = now - h.createdAt < 7 * DAY ? 'new' : 'dormant';
    return {
      id: h.id, name: h.name, ownerName: owner?.n ?? '—', ownerEmail: owner?.e ?? '', members: h.members.length, kids,
      lastActivity: last, logs30: logs30.get(h.id) ?? 0, createdAt: h.createdAt, status: h.status, note: h.note,
      paid: paidBy.get(h.id) ?? 0, closedNet: closedBy.get(h.id) ?? 0, health,
    };
  });
}

export interface Overview {
  families: number; users: number; kids: number; pendingInvites: number; expiredInvites: number;
  byHealth: Record<Health, number>; suspended: number; logs30: number;
  paidTotal: number; closedNetTotal: number; avgKids: number; avgMembers: number;
  new30: number; newPrev30: number;
  perMonth: { l: string; v: number }[]; logsPerDay: { l: string; v: number }[]; kidsDist: { l: string; v: number }[];
  topActive: FamilyRow[]; recent: FamilyRow[];
}

const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);

export function overview(d: AdminData, now: number): Overview {
  const rows = familyRows(d, now);
  const byHealth: Record<Health, number> = { new: 0, active: 0, idle: 0, dormant: 0, empty: 0 };
  rows.forEach((r) => byHealth[r.health]++);
  const users = new Set(d.households.flatMap((h) => h.members.map((m) => m.uid))).size;
  const kids = d.kids.length;

  const months: { l: string; v: number }[] = [];
  const cur = new Date(now);
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() - i, 1));
    const key = dt.toISOString().slice(0, 7);
    months.push({ l: key.slice(5) + '/' + key.slice(2, 4), v: d.households.filter((h) => ymd(h.createdAt).startsWith(key)).length });
  }
  const perDay = new Map<string, number>();
  d.logs.forEach((l) => perDay.set(l.date, (perDay.get(l.date) ?? 0) + 1));
  const logsPerDay = Array.from({ length: 30 }, (_, i) => {
    const day = ymd(now - (29 - i) * DAY);
    return { l: day.slice(8) + '/' + day.slice(5, 7), v: perDay.get(day) ?? 0 };
  });
  const dist = new Map<string, number>();
  rows.forEach((r) => { const k = r.kids >= 4 ? '4+' : String(r.kids); dist.set(k, (dist.get(k) ?? 0) + 1); });

  return {
    families: d.households.length, users, kids,
    pendingInvites: d.invites.filter((i) => i.expiresAt > now).length,
    expiredInvites: d.invites.filter((i) => i.expiresAt <= now).length,
    byHealth, suspended: rows.filter((r) => r.status === 'suspended').length,
    logs30: rows.reduce((t, r) => t + r.logs30, 0),
    paidTotal: d.payments.reduce((t, p) => t + p.amount, 0),
    closedNetTotal: d.closings.reduce((t, c) => t + c.net, 0),
    avgKids: d.households.length ? Math.round((kids / d.households.length) * 10) / 10 : 0,
    avgMembers: d.households.length ? Math.round((d.households.reduce((t, h) => t + h.members.length, 0) / d.households.length) * 10) / 10 : 0,
    new30: d.households.filter((h) => now - h.createdAt <= 30 * DAY).length,
    newPrev30: d.households.filter((h) => now - h.createdAt > 30 * DAY && now - h.createdAt <= 60 * DAY).length,
    perMonth: months, logsPerDay,
    kidsDist: ['0', '1', '2', '3', '4+'].map((l) => ({ l, v: dist.get(l) ?? 0 })),
    topActive: [...rows].sort((a, b) => b.logs30 - a.logs30).filter((r) => r.logs30 > 0).slice(0, 5),
    recent: [...rows].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
  };
}

export interface UserRow { uid: string; n: string; e: string; owner: boolean; hid: string; family: string; status: 'active' | 'suspended' }
export function userRows(d: AdminData): UserRow[] {
  return d.households.flatMap((h) => h.members.map((m) => ({ uid: m.uid, n: m.n, e: m.e, owner: m.owner, hid: h.id, family: h.name, status: h.status })));
}

/** Pagamentos e fechamentos por mês (AAAA-MM), para o financeiro. */
export function financeByMonth(d: AdminData): { m: string; net: number; paid: number }[] {
  const map = new Map<string, { net: number; paid: number }>();
  const slot = (m: string) => { let v = map.get(m); if (!v) { v = { net: 0, paid: 0 }; map.set(m, v); } return v; };
  d.closings.forEach((c) => { slot(c.month).net += c.net; });
  d.payments.forEach((p) => { slot(p.date.slice(0, 7)).paid += p.amount; });
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12).map(([m, v]) => ({ m, ...v }));
}

const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
export function toCsv(head: string[], rows: (string | number)[][]): string {
  return '﻿' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}

/** Política de senha do administrador. */
export function adminPasswordProblem(p: string, current = ''): string | null {
  if (p.length < 12) return 'Use pelo menos 12 caracteres.';
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p)) return 'Misture letras maiúsculas e minúsculas.';
  if (!/\d/.test(p)) return 'Inclua pelo menos um número.';
  if (!/[^A-Za-z0-9]/.test(p)) return 'Inclua pelo menos um símbolo (por exemplo ! @ # $ %).';
  if (current && p === current) return 'A nova senha precisa ser diferente da senha temporária.';
  return null;
}
