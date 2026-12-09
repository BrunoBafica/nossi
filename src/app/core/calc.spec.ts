import { describe, expect, it } from 'vitest';
import { amounts, inVacation, itemsOfDay, monthSeps, montante, splitNet, summarizeMonth } from './calc';
import { AppState, Kid } from './models';

const kid: Kid = {
  id: 'k1', n: 'Ana', c: '#000',
  r: [{ id: 'r1', h: '07:00', n: 'Acordar', d: [1, 2, 3, 4, 5] }, { id: 'r2', h: '08:00', n: 'Cama', d: [1, 2, 3, 4, 5] }],
};
const state = (): AppState => ({
  kids: [kid], bonus: 500, closings: {}, payments: [], separations: [],
  acts: [{ id: 'a1', n: 'Ajudou', v: 200, t: 'p' }, { id: 'a4', n: 'Desobedeceu', v: 200, t: 'x' }],
  // 2026-11-23 é segunda-feira
  log: { 'k1|2026-11-23': { r: { r1: 1, r2: 1 }, a: { a1: 2, a4: 1 } } },
});

describe('calc', () => {
  it('separa ganhos e descontos do dia', () => {
    expect(amounts(state().log['k1|2026-11-23'], state().acts)).toEqual([400, 200]);
  });

  it('resume o mês com bônus e saldo', () => {
    const m = summarizeMonth(state(), kid, '2026-11', '2026-11-23');
    expect(m.P).toBe(32);
    expect(m.D).toBe(2);
    expect(m.full).toBe(1);
    expect(m.B).toBe(500);
    expect(m.net).toBe(700);
    expect(m.pct).toBe(6);
  });

  it('não conta dias futuros no percentual da rotina', () => {
    const m = summarizeMonth(state(), kid, '2026-11', '2026-11-02');
    expect(m.P).toBe(2);
  });
});

import { currentStreak, itemStats } from './calc';
import { buildCsv } from './csv';

describe('calc – painel', () => {
  it('conta a sequência de dias 100% e não quebra com o dia de hoje em andamento', () => {
    expect(currentStreak(state(), kid, '2026-11-23')).toBe(1);
    expect(currentStreak(state(), kid, '2026-11-24')).toBe(1);
  });

  it('quebra a sequência quando um dia passado está incompleto', () => {
    const s = state();
    s.log['k1|2026-11-20'] = { r: { r1: 1 }, a: {} }; // sexta incompleta
    expect(currentStreak(s, kid, '2026-11-23')).toBe(1);
    s.log['k1|2026-11-20'] = { r: { r1: 1, r2: 1 }, a: {} };
    expect(currentStreak(s, kid, '2026-11-23')).toBe(2);
  });

  it('calcula o cumprimento por tarefa', () => {
    const st = itemStats(state(), kid, '2026-11', '2026-11-23');
    expect(st).toHaveLength(2);
    expect(st[0].planned).toBe(16);
    expect(st[0].done).toBe(1);
    expect(st[0].pct).toBe(6);
  });

  it('gera a série diária com saldo acumulado e dias futuros vazios', () => {
    const m = summarizeMonth(state(), kid, '2026-11', '2026-11-23');
    expect(m.series).toHaveLength(30);
    expect(m.series[22].cum).toBe(700);
    expect(m.series[22].pct).toBe(100);
    expect(m.series[29].cum).toBeNull();
  });

  it('exporta CSV com separador ; e vírgula decimal', () => {
    const csv = buildCsv(kid, summarizeMonth(state(), kid, '2026-11', '2026-11-23'));
    expect(csv).toContain('Data;Dia;Rotina feita');
    expect(csv).toContain('23/11/2026;Seg;2;2;4,00;2,00');
    expect(csv).toContain('Saldo do mês;;;;7,00;');
  });
});

import { actCounts, ledger, resolveMonth, streakInfo } from './calc';

describe('calc – fechamento e livro-caixa', () => {
  it('usa o fechamento quando o mês está fechado (valores congelados)', () => {
    const s = state();
    const live = resolveMonth(s, kid, '2026-11', '2026-11-23');
    expect(live.closed).toBeNull();
    s.closings['k1|2026-11'] = { kidId: 'k1', month: '2026-11', summary: live.m, byAct: actCounts(s.acts, live.m), closedAt: 1, closedBy: 'u' };
    s.acts[0].v = 99999; // mudar o valor depois não altera o mês fechado
    const frozen = resolveMonth(s, kid, '2026-11', '2026-11-30');
    expect(frozen.closed).not.toBeNull();
    expect(frozen.m.net).toBe(700);
  });

  it('calcula o saldo a pagar: meses fechados menos pagamentos', () => {
    const s = state();
    const m = summarizeMonth(s, kid, '2026-11', '2026-11-23');
    s.closings['k1|2026-11'] = { kidId: 'k1', month: '2026-11', summary: m, byAct: [], closedAt: 1, closedBy: 'u' };
    s.payments.push({ id: 'p1', kidId: 'k1', amount: 300, date: '2026-12-01', note: '', by: 'u', createdAt: 1 });
    expect(ledger(s, 'k1')).toMatchObject({ closedNet: 700, paid: 300, due: 400 });
  });

  it('marca a sequência como limitada quando atinge o histórico carregado', () => {
    const s = state();
    const all: Kid = { ...kid, r: [{ id: 'r1', h: '07:00', n: 'x', d: [0, 1, 2, 3, 4, 5, 6] }] };
    for (let i = 0; i < 90; i++) {
      const d = new Date('2026-11-23T12:00:00');
      d.setDate(d.getDate() - i);
      s.log[`k1|${d.toISOString().slice(0, 10)}`] = { r: { r1: 1 }, a: {} };
    }
    const info = streakInfo(s, all, '2026-11-23');
    expect(info.n).toBe(90);
    expect(info.capped).toBe(true);
  });

  it('separa 20% para investir e 10% de dízimo do saldo', () => {
    expect(splitNet(10000)).toEqual({ invest: 2000, tithe: 1000, free: 7000 });
    expect(splitNet(0)).toEqual({ invest: 0, tithe: 0, free: 0 });
    expect(splitNet(-500)).toEqual({ invest: 0, tithe: 0, free: 0 });
  });

  it('arredondamento nunca perde centavos', () => {
    for (const n of [1, 7, 333, 1234, 99999]) {
      const x = splitNet(n);
      expect(x.invest + x.tithe + x.free).toBe(n);
    }
  });

  it('soma investimento e dízimo dos meses fechados no livro-caixa', () => {
    const s = state();
    const sum = (net: number) => ({ ...summarizeMonth(s, kid, '2026-11', '2026-11-23'), net });
    s.closings = {
      'k1|2026-10': { kidId: 'k1', month: '2026-10', summary: sum(10000), byAct: [], closedAt: 0, closedBy: 'x' },
      'k1|2026-11': { kidId: 'k1', month: '2026-11', summary: sum(5000), byAct: [], closedAt: 0, closedBy: 'x' },
    };
    expect(ledger(s, 'k1')).toMatchObject({ closedNet: 15000, invest: 3000, tithe: 1500, free: 10500 });
  });

  it('montante: separa o que já foi guardado/dizimado do que falta', () => {
    const s = state();
    const sum = (net: number) => ({ ...summarizeMonth(s, kid, '2026-11', '2026-11-23'), net });
    s.closings = {
      'k1|2026-10': { kidId: 'k1', month: '2026-10', summary: sum(10000), byAct: [], closedAt: 0, closedBy: 'x' },
      'k1|2026-11': { kidId: 'k1', month: '2026-11', summary: sum(5000), byAct: [], closedAt: 0, closedBy: 'x' },
      'k1|2025-12': { kidId: 'k1', month: '2025-12', summary: sum(2000), byAct: [], closedAt: 0, closedBy: 'x' },
    };
    s.separations = [{ id: 'k1_2026-10_invest', kidId: 'k1', month: '2026-10', kind: 'invest', amount: 2000, date: '2026-12-08', by: 'u', createdAt: 1 }];
    const m26 = montante(monthSeps(s, 'k1', '2026'));
    expect(m26).toMatchObject({ months: 2, earned: 15000, saved: 2000, tithed: 0, toSave: 1000, toTithe: 1500, free: 10500 });
    expect(montante(monthSeps(s, 'k1'))).toMatchObject({ months: 3, earned: 17000 });
  });

  it('modo férias: usa a rotina de férias só dentro do período', () => {
    const k: Kid = { id: 'k1', n: 'Ana', c: '#fff',
      r: [{ id: 'e1', h: '07:00', n: 'Escola', d: [1, 2, 3, 4, 5] }],
      rv: [{ id: 'f1', h: '10:00', n: 'Brincar', d: [1, 2, 3, 4, 5] }],
      vac: [{ f: '2026-12-10', t: '2026-12-20' }, { f: '2027-01-05' }] };
    expect(inVacation(k, '2026-12-09')).toBe(false);
    expect(inVacation(k, '2026-12-10')).toBe(true);
    expect(inVacation(k, '2026-12-19')).toBe(true);
    expect(inVacation(k, '2026-12-20')).toBe(false);
    expect(inVacation(k, '2027-02-01')).toBe(true);
    expect(itemsOfDay(k, '2026-12-09').map((i) => i.id)).toEqual(['e1']);
    expect(itemsOfDay(k, '2026-12-11').map((i) => i.id)).toEqual(['f1']);
    const s = state();
    s.log['k1|2026-12-11'] = { r: { f1: 1 }, a: {} };
    const st = itemStats(s, k, '2026-12', '2026-12-18');
    expect(st.find((x) => x.id === 'f1')).toMatchObject({ planned: 7, done: 1, n: 'Brincar (férias)' });
    expect(st.find((x) => x.id === 'e1')?.planned).toBe(7);
  });
});
