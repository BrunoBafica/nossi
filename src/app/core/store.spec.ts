import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { FamilyService } from './family.service';
import { FirestoreGateway } from './firestore.gateway';
import { migrateLegacy, StoreService } from './store.service';
import { ledger } from './calc';
import { ymd } from './date-utils';
import { AuthService as DemoAuth } from '../demo/auth.service.demo';
import { FamilyService as DemoFamily } from '../demo/family.service.demo';
import { FirestoreGateway as DemoGateway } from '../demo/firestore.gateway.demo';

async function store() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useClass: DemoAuth },
      { provide: FamilyService, useClass: DemoFamily },
      { provide: FirestoreGateway, useClass: DemoGateway },
    ],
  });
  const s = TestBed.inject(StoreService);
  TestBed.tick();
  await new Promise((r) => setTimeout(r, 10));
  return s;
}

describe('StoreService', () => {
  it('carrega os dados pelo gateway', async () => {
    const s = await store();
    expect(s.state().kids.length).toBe(2);
    expect(s.state().acts.every((a) => Number.isInteger(a.v))).toBe(true);
  });

  it('fecha o mês, congela e bloqueia edições', async () => {
    const s = await store();
    const kid = s.state().kids[0];
    const month = ymd(new Date()).slice(0, 7);
    const before = JSON.stringify(s.state().log);
    s.closeMonth(kid.id, month);
    expect(s.isClosed(kid.id, month + '-10')).toBe(true);
    s.setRoutineDone(kid.id, month + '-10', kid.r[0].id, true); // bloqueado
    s.incActivity(kid.id, month + '-10', 'a1', 1); // bloqueado
    expect(JSON.stringify(s.state().log)).toBe(before);
    s.reopenMonth(kid.id, month);
    expect(s.isClosed(kid.id, month + '-10')).toBe(false);
  });

  it('registra pagamentos e atualiza o livro-caixa', async () => {
    const s = await store();
    const kid = s.state().kids[0];
    const month = ymd(new Date()).slice(0, 7);
    s.closeMonth(kid.id, month);
    const net = ledger(s.state(), kid.id).closedNet;
    s.addPayment(kid.id, 250, ymd(new Date()), 'pix');
    s.addPayment(kid.id, 0, ymd(new Date()), 'ignorado');
    expect(s.state().payments.length).toBe(1);
    expect(ledger(s.state(), kid.id).due).toBe(net - 250);
    s.removePayment(s.state().payments[0].id);
    expect(s.state().payments.length).toBe(0);
  });

  it('adiciona atividades em centavos', async () => {
    const s = await store();
    s.addActivity('p');
    const a = s.state().acts.at(-1)!;
    expect(a.v).toBe(100);
    s.patchActivity(a.id, { v: 350 });
    expect(s.state().acts.at(-1)!.v).toBe(350);
  });
});

describe('migrateLegacy', () => {
  it('converte reais para centavos e preserva os registros', () => {
    const m = migrateLegacy({
      kids: [{ id: 'k', n: 'Ana', c: '#000', r: [] }],
      acts: [{ id: 'a', n: 'x', v: 2.5, t: 'p' }, { id: 'b', n: 'y', v: 0.1, t: 'x' }],
      bonus: 1.2,
      log: { 'k|2026-01-01': { r: {}, a: { a: 1 } } },
    });
    expect(m.acts.map((a) => a.v)).toEqual([250, 10]);
    expect(m.bonus).toBe(120);
    expect(m.kids[0].o).toBe(0);
    expect(Object.keys(m.log)).toHaveLength(1);
  });
  it('aceita documento vazio', () => {
    expect(migrateLegacy(null).kids).toEqual([]);
  });
});
