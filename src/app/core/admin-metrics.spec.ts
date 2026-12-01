import { describe, expect, it } from 'vitest';
import { AdminData, adminPasswordProblem, familyRows, financeByMonth, overview, toCsv } from './admin-metrics';

const NOW = Date.UTC(2026, 11, 1, 12);
const D = 86400000;
const mem = (uid: string, owner = false) => ({ uid, n: uid, e: `${uid}@x.com`, owner });
const data = (): AdminData => ({
  households: [
    { id: 'a', name: 'A', ownerUid: 'u1', members: [mem('u1', true), mem('u2')], createdAt: NOW - 100 * D, status: 'active', note: '' },
    { id: 'b', name: 'B', ownerUid: 'u3', members: [mem('u3', true)], createdAt: NOW - 2 * D, status: 'active', note: '' },
    { id: 'c', name: 'C', ownerUid: 'u4', members: [mem('u4', true)], createdAt: NOW - 60 * D, status: 'suspended', note: 'x' },
    { id: 'd', name: 'D', ownerUid: 'u5', members: [mem('u5', true)], createdAt: NOW - 50 * D, status: 'active', note: '' },
  ],
  kids: [
    { hid: 'a', id: 'k1', n: 'Ana', c: '#f00', routines: 5 }, { hid: 'a', id: 'k2', n: 'Pedro', c: '#00f', routines: 3 },
    { hid: 'b', id: 'k3', n: 'Lia', c: '#0f0', routines: 1 }, { hid: 'd', id: 'k4', n: 'Zé', c: '#0f0', routines: 1 },
  ],
  logs: [
    { hid: 'a', kidId: 'k1', date: '2026-11-30', done: 3, acts: 1, updatedAt: NOW - D },
    { hid: 'a', kidId: 'k2', date: '2026-11-30', done: 1, acts: 0, updatedAt: NOW - D },
    { hid: 'd', kidId: 'k4', date: '2026-11-10', done: 1, acts: 0, updatedAt: NOW - 21 * D },
  ],
  closings: [{ hid: 'a', kidId: 'k1', month: '2026-10', net: 5000, pct: 90, closedAt: NOW - 20 * D }],
  payments: [{ hid: 'a', kidId: 'k1', amount: 2000, date: '2026-11-05', createdAt: NOW - 25 * D }],
  invites: [
    { email: 'x@x.com', hid: 'a', familyName: 'A', createdAt: NOW - D, expiresAt: NOW + 5 * D },
    { email: 'y@x.com', hid: 'a', familyName: 'A', createdAt: NOW - 10 * D, expiresAt: NOW - 3 * D },
  ],
  audit: [], loadedAt: NOW,
});

describe('admin-metrics', () => {
  it('classifica a saúde das famílias', () => {
    const h = Object.fromEntries(familyRows(data(), NOW).map((r) => [r.id, r.health]));
    expect(h).toEqual({ a: 'active', b: 'new', c: 'empty', d: 'idle' });
  });
  it('agrega a visão geral', () => {
    const o = overview(data(), NOW);
    expect(o.families).toBe(4);
    expect(o.users).toBe(5);
    expect(o.kids).toBe(4);
    expect(o.pendingInvites).toBe(1);
    expect(o.expiredInvites).toBe(1);
    expect(o.suspended).toBe(1);
    expect(o.paidTotal).toBe(2000);
    expect(o.closedNetTotal).toBe(5000);
    expect(o.new30).toBe(1);
    expect(o.perMonth).toHaveLength(6);
    expect(o.logsPerDay).toHaveLength(30);
    expect(o.kidsDist.map((x) => x.v)).toEqual([1, 2, 1, 0, 0]);
    expect(o.topActive[0].id).toBe('a');
  });
  it('financeiro por mês', () => {
    expect(financeByMonth(data())).toEqual([{ m: '2026-10', net: 5000, paid: 0 }, { m: '2026-11', net: 0, paid: 2000 }]);
  });
  it('CSV escapa aspas', () => { expect(toCsv(['a'], [['x"y']])).toContain('"x""y"'); });
  it('política de senha do admin', () => {
    expect(adminPasswordProblem('curta1!A')).toBeTruthy();
    expect(adminPasswordProblem('semsimbolo123ABC')).toBeTruthy();
    expect(adminPasswordProblem('Temp-Senha-123!', 'Temp-Senha-123!')).toBeTruthy();
    expect(adminPasswordProblem('Nova-Senha-Forte-9!', 'Temp')).toBeNull();
  });
});
