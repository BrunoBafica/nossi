/**
 * Testes das regras do Firestore. Rodam contra o EMULADOR:
 *   npm run test:rules
 * (precisa de Java e do firebase-tools; veja docs/GUIA-DE-CONFIGURACAO.md)
 */
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, arrayUnion, addDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const HID = 'fam1';

const as = (uid: string, email: string, verified = true) =>
  env.authenticatedContext(uid, { email, email_verified: verified }).firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rotina-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'households', HID), {
      name: 'Silva', ownerUid: 'dono', members: ['dono', 'mae'], schemaVersion: 2,
      memberInfo: { dono: { n: 'Dono', e: 'dono@x.com' }, mae: { n: 'Mãe', e: 'mae@x.com' } },
    });
    await setDoc(doc(db, 'households', HID, 'kids', 'k1'), { n: 'Ana', c: '#000', r: [] });
  });
});

const kid = { n: 'Bia', c: '#fff', r: [] };
const log = { kidId: 'k1', date: '2026-11-23', r: {}, a: {} };
const closing = { kidId: 'k1', month: '2026-10', summary: { net: 100 }, byAct: [], closedAt: 1, closedBy: 'dono' };
const payment = { kidId: 'k1', amount: 500, date: '2026-11-01', note: '', by: 'dono', createdAt: 1 };

describe('acesso à família', () => {
  it('membro verificado lê; não membro, não verificado e anônimo não', async () => {
    await assertSucceeds(getDoc(doc(as('dono', 'dono@x.com'), 'households', HID, 'kids', 'k1')));
    await assertFails(getDoc(doc(as('estranho', 'e@x.com'), 'households', HID, 'kids', 'k1')));
    await assertFails(getDoc(doc(as('dono', 'dono@x.com', false), 'households', HID, 'kids', 'k1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'households', HID, 'kids', 'k1')));
  });

  it('família só pode ser criada com o próprio uid como único membro e dono', async () => {
    const db = as('novo', 'n@x.com');
    await assertSucceeds(setDoc(doc(db, 'households', 'f2'), { name: 'X', ownerUid: 'novo', members: ['novo'], memberInfo: {}, schemaVersion: 2 }));
    await assertFails(setDoc(doc(db, 'households', 'f3'), { name: 'X', ownerUid: 'outro', members: ['novo'] }));
    await assertFails(setDoc(doc(db, 'households', 'f4'), { name: 'X', ownerUid: 'novo', members: ['novo', 'outro'] }));
  });
});

describe('validação de dados', () => {
  it('rejeita campos extras, nomes vazios e valores fora do limite', async () => {
    const db = as('dono', 'dono@x.com');
    await assertSucceeds(setDoc(doc(db, 'households', HID, 'kids', 'k2'), kid));
    await assertFails(setDoc(doc(db, 'households', HID, 'kids', 'k3'), { ...kid, hack: 1 }));
    await assertFails(setDoc(doc(db, 'households', HID, 'kids', 'k4'), { ...kid, n: '' }));
    await assertSucceeds(setDoc(doc(db, 'households', HID, 'settings', 'config'), { acts: [], bonus: 100 }));
    await assertFails(setDoc(doc(db, 'households', HID, 'settings', 'config'), { acts: [], bonus: -1 }));
    await assertFails(setDoc(doc(db, 'households', HID, 'settings', 'config'), { acts: [], bonus: 1.5 }));
    await assertSucceeds(setDoc(doc(db, 'households', HID, 'logs', 'k1_2026-11-23'), log));
    await assertFails(setDoc(doc(db, 'households', HID, 'logs', 'x'), { ...log, date: '23/11/2026' }));
  });
});

describe('fechamentos e pagamentos', () => {
  it('fechamento só se cria (imutável); só o dono reabre', async () => {
    const d = as('dono', 'dono@x.com'), m = as('mae', 'mae@x.com');
    await assertSucceeds(setDoc(doc(d, 'households', HID, 'closings', 'k1_2026-10'), closing));
    await assertFails(updateDoc(doc(d, 'households', HID, 'closings', 'k1_2026-10'), { summary: { net: 999 } }));
    await assertFails(deleteDoc(doc(m, 'households', HID, 'closings', 'k1_2026-10')));
    await assertSucceeds(deleteDoc(doc(d, 'households', HID, 'closings', 'k1_2026-10')));
  });

  it('pagamento: valor inteiro positivo, imutável, só o dono apaga', async () => {
    const d = as('dono', 'dono@x.com'), m = as('mae', 'mae@x.com');
    await assertSucceeds(setDoc(doc(m, 'households', HID, 'payments', 'p1'), { ...payment, by: 'mae' }));
    await assertFails(setDoc(doc(m, 'households', HID, 'payments', 'p2'), { ...payment, by: 'mae', amount: 0 }));
    await assertFails(setDoc(doc(m, 'households', HID, 'payments', 'p3'), { ...payment, by: 'mae', amount: 1.5 }));
    await assertFails(setDoc(doc(m, 'households', HID, 'payments', 'p4'), { ...payment, by: 'dono' }));
    await assertFails(updateDoc(doc(m, 'households', HID, 'payments', 'p1'), { amount: 1 }));
    await assertFails(deleteDoc(doc(m, 'households', HID, 'payments', 'p1')));
    await assertSucceeds(deleteDoc(doc(d, 'households', HID, 'payments', 'p1')));
  });

  it('separações: um registro por filho/mês/tipo, qualquer responsável marca e desfaz', async () => {
    const m = as('mae', 'mae@x.com');
    const sep = { kidId: 'k1', month: '2026-11', kind: 'invest', amount: 1000, date: '2026-12-08', by: 'mae', createdAt: 1 };
    await assertSucceeds(setDoc(doc(m, 'households', HID, 'separations', 'k1_2026-11_invest'), sep));
    await assertFails(setDoc(doc(m, 'households', HID, 'separations', 'outro-id'), sep));
    await assertFails(setDoc(doc(m, 'households', HID, 'separations', 'k1_2026-11_tithe'), { ...sep, kind: 'tithe', amount: 0 }));
    await assertFails(updateDoc(doc(m, 'households', HID, 'separations', 'k1_2026-11_invest'), { amount: 1 }));
    await assertSucceeds(deleteDoc(doc(m, 'households', HID, 'separations', 'k1_2026-11_invest')));
  });
});

describe('convites e membros', () => {
  const future = () => Timestamp.fromMillis(Date.now() + 3 * 86400000);
  const invite = { familyId: HID, familyName: 'Silva', invitedBy: 'dono', createdAt: Timestamp.now(), expiresAt: future() };

  it('membro cria convite com validade ≤ 8 dias; não membro não cria', async () => {
    await assertSucceeds(setDoc(doc(as('dono', 'dono@x.com'), 'invites', 'avo@x.com'), invite));
    await assertFails(setDoc(doc(as('estranho', 'e@x.com'), 'invites', 'b@x.com'), { ...invite, invitedBy: 'estranho' }));
    await assertFails(setDoc(doc(as('dono', 'dono@x.com'), 'invites', 'c@x.com'), { ...invite, expiresAt: Timestamp.fromMillis(Date.now() + 30 * 86400000) }));
  });

  it('convidado entra só com convite válido do próprio e-mail', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'invites', 'avo@x.com'), invite));
    const avo = as('avo', 'avo@x.com');
    await assertSucceeds(updateDoc(doc(avo, 'households', HID), { members: arrayUnion('avo'), 'memberInfo.avo': { n: 'Avó', e: 'avo@x.com' } }));
    const outro = as('outro', 'outro@x.com');
    await assertFails(updateDoc(doc(outro, 'households', HID), { members: arrayUnion('outro') }));
  });

  it('convite expirado não permite entrar', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'invites', 'avo@x.com'), { ...invite, expiresAt: Timestamp.fromMillis(Date.now() - 1000) }));
    await assertFails(updateDoc(doc(as('avo', 'avo@x.com'), 'households', HID), { members: arrayUnion('avo') }));
  });

  it('dono remove membro; membro comum não remove os outros; membro sai sozinho', async () => {
    const mae = as('mae', 'mae@x.com'), dono = as('dono', 'dono@x.com');
    await assertFails(updateDoc(doc(mae, 'households', HID), { members: ['mae'] })); // tentando remover o dono
    await assertSucceeds(updateDoc(doc(mae, 'households', HID), { members: ['dono'], 'memberInfo.mae': null })); // saindo
    await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'households', HID), { members: ['dono', 'mae'] }));
    await assertSucceeds(updateDoc(doc(dono, 'households', HID), { members: ['dono'] })); // dono remove a mãe
    await assertFails(updateDoc(doc(dono, 'households', HID), { ownerUid: 'mae' })); // não troca de dono
  });

  it('só o dono exclui a família', async () => {
    await assertFails(deleteDoc(doc(as('mae', 'mae@x.com'), 'households', HID)));
    await assertSucceeds(deleteDoc(doc(as('dono', 'dono@x.com'), 'households', HID)));
  });
});


describe('administrador', () => {
  const seedAdmin = (mustChange: boolean) => env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'admins', 'adm'), { email: 'adm@x.com', mustChangePassword: mustChange });
  });

  it('com senha temporária, não lê nada além do próprio documento', async () => {
    await seedAdmin(true);
    const db = as('adm', 'adm@x.com');
    await assertSucceeds(getDoc(doc(db, 'admins', 'adm')));
    await assertFails(getDocs(collection(db, 'households')));
    await assertFails(getDocs(collectionGroup(db, 'kids')));
  });

  it('só conclui a troca de senha uma vez, sem mexer em outros campos', async () => {
    await seedAdmin(true);
    const db = as('adm', 'adm@x.com');
    await assertFails(updateDoc(doc(db, 'admins', 'adm'), { email: 'outro@x.com' }));
    await assertFails(updateDoc(doc(db, 'admins', 'adm'), { mustChangePassword: false, extra: 1 }));
    await assertSucceeds(updateDoc(doc(db, 'admins', 'adm'), { mustChangePassword: false }));
    await assertFails(updateDoc(doc(db, 'admins', 'adm'), { mustChangePassword: true }));
  });

  it('usuário comum não vira admin nem lê o sistema', async () => {
    const db = as('dono', 'dono@x.com');
    await assertFails(setDoc(doc(db, 'admins', 'dono'), { mustChangePassword: false }));
    await assertFails(getDocs(collection(db, 'households')));
    await assertFails(getDocs(collectionGroup(db, 'kids')));
  });

  it('admin liberado lê tudo, mas não altera dados da família', async () => {
    await seedAdmin(false);
    const db = as('adm', 'adm@x.com');
    await assertSucceeds(getDocs(collection(db, 'households')));
    await assertSucceeds(getDocs(collectionGroup(db, 'kids')));
    await assertSucceeds(getDocs(collection(db, 'invites')));
    await assertFails(setDoc(doc(db, 'households', HID, 'kids', 'k2'), kid));
    await assertFails(updateDoc(doc(db, 'households', HID), { name: 'Hack' }));
    await assertFails(deleteDoc(doc(db, 'households', HID)));
  });

  it('admin suspende e reativa; membro não consegue se auto-reativar', async () => {
    await seedAdmin(false);
    const adm = as('adm', 'adm@x.com');
    await assertSucceeds(updateDoc(doc(adm, 'households', HID), { adminStatus: 'suspended', adminNote: 'abuso' }));
    await assertFails(updateDoc(doc(adm, 'households', HID), { adminStatus: 'banido' }));
    const dono = as('dono', 'dono@x.com');
    await assertFails(updateDoc(doc(dono, 'households', HID), { adminStatus: 'active' }));
    await assertSucceeds(getDoc(doc(dono, 'households', HID, 'kids', 'k1'))); // leitura continua
    await assertFails(setDoc(doc(dono, 'households', HID, 'kids', 'k2'), kid)); // escrita bloqueada
    await assertSucceeds(deleteDoc(doc(dono, 'households', HID, 'kids', 'k1'))); // exclusão (LGPD) continua
  });

  it('auditoria só acrescenta, com o próprio uid', async () => {
    await seedAdmin(false);
    const db = as('adm', 'adm@x.com');
    const entry = { by: 'adm', byEmail: 'adm@x.com', action: 'a', target: 't', detail: 'd', at: Timestamp.now() };
    await assertFails(addDoc(collection(db, 'adminLog'), entry)); // `at` precisa ser o horário do servidor
    const { serverTimestamp } = await import('firebase/firestore');
    const ref = await addDoc(collection(db, 'adminLog'), { ...entry, at: serverTimestamp() });
    await assertFails(updateDoc(ref, { detail: 'x' }));
    await assertFails(deleteDoc(ref));
    await assertFails(addDoc(collection(db, 'adminLog'), { ...entry, by: 'outro', at: serverTimestamp() }));
  });
});

describe('acesso do filho (visualizador)', () => {
  const today = new Date().toISOString().slice(0, 10);
  const child = () => env.authenticatedContext('crianca1', { email: 'abc234@kids.nossi.app', email_verified: false }).firestore();
  const link = { hid: HID, kidId: 'k1', n: 'Ana', createdBy: 'dono', createdAt: 1 };

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'viewers', 'crianca1'), link);
      await setDoc(doc(db, 'households', HID, 'kids', 'k2'), { n: 'Beto', c: '#111', r: [] });
      await setDoc(doc(db, 'households', HID, 'settings', 'config'), { acts: [], bonus: 100 });
      await setDoc(doc(db, 'households', HID, 'logs', `k1_${today}`), { kidId: 'k1', date: today, r: {}, a: { x: 2 } });
      await setDoc(doc(db, 'households', HID, 'logs', 'k2_2026-11-23'), { kidId: 'k2', date: '2026-11-23', r: {}, a: {} });
      await setDoc(doc(db, 'households', HID, 'closings', 'k1|2026-10'), closing);
      await setDoc(doc(db, 'households', HID, 'closings', 'k2|2026-10'), { ...closing, kidId: 'k2' });
      await setDoc(doc(db, 'households', HID, 'payments', 'p1'), payment);
    });
  });

  it('lê só os dados do próprio filho', async () => {
    const c = child();
    await assertSucceeds(getDoc(doc(c, 'households', HID, 'kids', 'k1')));
    await assertFails(getDoc(doc(c, 'households', HID, 'kids', 'k2')));
    await assertSucceeds(getDoc(doc(c, 'households', HID, 'settings', 'config')));
    await assertSucceeds(getDocs(query(collection(c, 'households', HID, 'logs'), where('kidId', '==', 'k1'))));
    await assertFails(getDocs(collection(c, 'households', HID, 'logs')));
    await assertFails(getDocs(query(collection(c, 'households', HID, 'logs'), where('kidId', '==', 'k2'))));
    await assertSucceeds(getDocs(query(collection(c, 'households', HID, 'closings'), where('kidId', '==', 'k1'))));
    await assertFails(getDocs(collection(c, 'households', HID, 'closings')));
    await assertSucceeds(getDocs(query(collection(c, 'households', HID, 'payments'), where('kidId', '==', 'k1'))));
    await assertFails(getDoc(doc(c, 'households', HID)));
  });

  it('não escreve em nada além das próprias tarefas do dia', async () => {
    const c = child();
    await assertFails(setDoc(doc(c, 'households', HID, 'kids', 'k1'), kid));
    await assertFails(setDoc(doc(c, 'households', HID, 'settings', 'config'), { acts: [], bonus: 0 }));
    await assertFails(addDoc(collection(c, 'households', HID, 'payments'), payment));
    await assertFails(setDoc(doc(c, 'households', HID, 'closings', 'k1|2026-11'), { ...closing, month: '2026-11' }));
    await assertFails(setDoc(doc(c, 'viewers', 'outro'), { ...link, createdBy: 'crianca1' }));
  });

  it('marca tarefas só de hoje/ontem, só do próprio filho e sem mexer em ganhos', async () => {
    const c = child();
    const mine = doc(c, 'households', HID, 'logs', `k1_${today}`);
    await assertSucceeds(setDoc(mine, { kidId: 'k1', date: today, r: { t1: 1 }, a: { x: 2 }, updatedBy: 'crianca1', updatedAt: 1 }));
    await assertFails(setDoc(mine, { kidId: 'k1', date: today, r: { t1: 1 }, a: { x: 99 }, updatedBy: 'crianca1', updatedAt: 1 }));
    await assertFails(setDoc(mine, { kidId: 'k1', date: today, r: { t1: 1 }, a: { x: 2 }, updatedBy: 'outro', updatedAt: 1 }));
    await assertFails(setDoc(doc(c, 'households', HID, 'logs', 'k1_2026-01-05'), { kidId: 'k1', date: '2026-01-05', r: { t1: 1 }, a: {}, updatedBy: 'crianca1', updatedAt: 1 }));
    await assertFails(setDoc(doc(c, 'households', HID, 'logs', `k2_${today}`), { kidId: 'k2', date: today, r: { t1: 1 }, a: {}, updatedBy: 'crianca1', updatedAt: 1 }));
    const ontem = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    await assertSucceeds(setDoc(doc(c, 'households', HID, 'logs', `k1_${ontem}`), { kidId: 'k1', date: ontem, r: { t1: 1 }, a: {}, updatedBy: 'crianca1', updatedAt: 1 }));
    await assertFails(setDoc(doc(c, 'households', HID, 'logs', `k1_${today.slice(0, 8)}01x`), { kidId: 'k1', date: today, r: {}, a: {}, updatedBy: 'crianca1', updatedAt: 1 }));
  });

  it('só um responsável cria, lista e apaga o acesso do filho', async () => {
    const mae = as('mae', 'mae@x.com');
    await assertSucceeds(setDoc(doc(mae, 'viewers', 'nova'), { ...link, createdBy: 'mae' }));
    await assertSucceeds(getDocs(query(collection(mae, 'viewers'), where('hid', '==', HID))));
    await assertFails(setDoc(doc(as('estranho', 'e@x.com'), 'viewers', 'x'), { ...link, createdBy: 'estranho' }));
    await assertFails(setDoc(doc(mae, 'viewers', 'forjado'), { ...link, createdBy: 'dono' }));
    await assertSucceeds(getDoc(doc(child(), 'viewers', 'crianca1')));
    await assertFails(getDoc(doc(child(), 'viewers', 'nova')));
    await assertSucceeds(deleteDoc(doc(mae, 'viewers', 'nova')));
    await assertFails(deleteDoc(doc(child(), 'viewers', 'crianca1')));
  });
});
