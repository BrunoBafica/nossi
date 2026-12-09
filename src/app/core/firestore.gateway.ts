import { Injectable } from '@angular/core';
import {
  DocumentData, QueryDocumentSnapshot, collection, doc, getDoc, getDocs, onSnapshot, orderBy, query,
  serverTimestamp, where, writeBatch,
} from 'firebase/firestore';
import { AppState, Closing, DayLog, Kid, Payment, Separation } from './models';
import { db } from './firebase';
import { Config, CoreHandlers, DataGateway } from './gateway';

type Batch = ReturnType<typeof writeBatch>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const pickKid = (d: QueryDocumentSnapshot): Kid => {
  const x = d.data();
  return { id: d.id, n: x['n'], c: x['c'], r: x['r'] ?? [], rv: x['rv'], vac: x['vac'], o: x['o'] };
};
const pickClosing = (x: DocumentData): Closing => ({
  kidId: x['kidId'], month: x['month'], summary: x['summary'], byAct: x['byAct'] ?? [], closedAt: x['closedAt'], closedBy: x['closedBy'],
});
const pickPayment = (d: QueryDocumentSnapshot): Payment => {
  const x = d.data();
  return { id: d.id, kidId: x['kidId'], amount: x['amount'], date: x['date'], note: x['note'] ?? '', by: x['by'], createdAt: x['createdAt'] };
};

const pickSeparation = (d: QueryDocumentSnapshot): Separation => {
  const x = d.data();
  return { id: d.id, kidId: x['kidId'], month: x['month'], kind: x['kind'], amount: x['amount'], date: x['date'], by: x['by'], createdAt: x['createdAt'] };
};

@Injectable({ providedIn: 'root' })
export class FirestoreGateway implements DataGateway {
  private col(hid: string, name: string) { return collection(db, 'households', hid, name); }

  watchCore(hid: string, h: CoreHandlers) {
    const err = (e: { code?: string }) => h.error(e.code ?? 'erro');
    const unsubs = [
      onSnapshot(this.col(hid, 'kids'), (sn) => { h.kids(sn.docs.map(pickKid)); h.error(''); }, err),
      onSnapshot(doc(db, 'households', hid, 'settings', 'config'),
        (sn) => h.config(sn.exists() ? ({ acts: sn.data()['acts'] ?? [], bonus: sn.data()['bonus'] ?? 0 } as Config) : null), err),
      onSnapshot(this.col(hid, 'closings'), (sn) => {
        const rec: Record<string, Closing> = {};
        for (const d of sn.docs) { const c = pickClosing(d.data()); rec[`${c.kidId}|${c.month}`] = c; }
        h.closings(rec);
      }, err),
      onSnapshot(query(this.col(hid, 'payments'), orderBy('date', 'desc')), (sn) => h.payments(sn.docs.map(pickPayment)), err),
      onSnapshot(this.col(hid, 'separations'), (sn) => h.separations(sn.docs.map(pickSeparation)), err),
    ];
    return () => unsubs.forEach((u) => u());
  }

  watchLogs(hid: string, from: string, to: string, onData: (r: Record<string, DayLog>) => void, onError: (c: string) => void) {
    const q = query(this.col(hid, 'logs'), where('date', '>=', from), where('date', '<=', to));
    return onSnapshot(q, (sn) => {
      const rec: Record<string, DayLog> = {};
      for (const d of sn.docs) { const x = d.data(); rec[`${x['kidId']}|${x['date']}`] = { r: x['r'] ?? {}, a: x['a'] ?? {} }; }
      onData(rec);
    }, (e) => onError(e.code ?? 'erro'));
  }

  /** Grava só o que mudou. Fechamentos e pagamentos são só de acréscimo (a regra impede alterar). */
  async persist(hid: string, prev: AppState, next: AppState, by: string) {
    const ops: ((b: Batch) => void)[] = [];
    const audit = { updatedBy: by, updatedAt: serverTimestamp() };
    const prevKids = new Map(prev.kids.map((k) => [k.id, k]));
    const nextIds = new Set(next.kids.map((k) => k.id));

    for (const k of next.kids) {
      if (same(prevKids.get(k.id), k)) continue;
      const { id, ...data } = k;
      const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
      ops.push((b) => b.set(doc(db, 'households', hid, 'kids', id), { ...clean, ...audit }));
    }
    for (const k of prev.kids) if (!nextIds.has(k.id)) ops.push((b) => b.delete(doc(db, 'households', hid, 'kids', k.id)));

    if (!same(prev.acts, next.acts) || prev.bonus !== next.bonus) {
      ops.push((b) => b.set(doc(db, 'households', hid, 'settings', 'config'), { acts: next.acts, bonus: next.bonus, ...audit }));
    }

    const logRef = (key: string) => doc(db, 'households', hid, 'logs', key.replace('|', '_'));
    for (const key of Object.keys(next.log)) {
      if (same(prev.log[key], next.log[key])) continue;
      const [kidId, date] = key.split('|');
      ops.push((b) => b.set(logRef(key), { kidId, date, ...next.log[key], ...audit }));
    }
    for (const key of Object.keys(prev.log)) if (!(key in next.log)) ops.push((b) => b.delete(logRef(key)));

    const closeRef = (c: { kidId: string; month: string }) => doc(db, 'households', hid, 'closings', `${c.kidId}_${c.month}`);
    for (const [key, c] of Object.entries(next.closings)) if (!(key in prev.closings)) ops.push((b) => b.set(closeRef(c), c));
    for (const [key, c] of Object.entries(prev.closings)) if (!(key in next.closings)) ops.push((b) => b.delete(closeRef(c)));

    const prevPay = new Set(prev.payments.map((p) => p.id)), nextPay = new Set(next.payments.map((p) => p.id));
    for (const p of next.payments) if (!prevPay.has(p.id)) { const { id, ...data } = p; ops.push((b) => b.set(doc(db, 'households', hid, 'payments', id), data)); }
    for (const p of prev.payments) if (!nextPay.has(p.id)) ops.push((b) => b.delete(doc(db, 'households', hid, 'payments', p.id)));

    const prevSep = new Set(prev.separations.map((x) => x.id)), nextSep = new Set(next.separations.map((x) => x.id));
    for (const x of next.separations) if (!prevSep.has(x.id)) { const { id, ...data } = x; ops.push((b) => b.set(doc(db, 'households', hid, 'separations', id), data)); }
    for (const x of prev.separations) if (!nextSep.has(x.id)) ops.push((b) => b.delete(doc(db, 'households', hid, 'separations', x.id)));

    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      ops.slice(i, i + 400).forEach((op) => op(batch));
      await batch.commit();
    }
  }

  async readLegacy(code: string) {
    const sn = await getDoc(doc(db, 'families', code.trim()));
    const json = sn.data()?.['json'] as string | undefined;
    if (!sn.exists() || !json) throw new Error('not-found');
    return JSON.parse(json);
  }

  async exportAll(hid: string) {
    const all = async (name: string) => (await getDocs(this.col(hid, name))).docs.map((d) => ({ id: d.id, ...d.data() }));
    const [kids, settings, logs, closings, payments, separations] = await Promise.all(['kids', 'settings', 'logs', 'closings', 'payments', 'separations'].map(all));
    return { kids, settings, logs, closings, payments, separations };
  }

  async deleteAll(hid: string) {
    const deleteDocs = async (docs: { ref: ReturnType<typeof doc> }[]) => {
      for (let i = 0; i < docs.length; i += 400) {
        const b = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
        await b.commit();
      }
    };
    for (const name of ['logs', 'kids', 'payments', 'separations', 'closings', 'settings']) await deleteDocs((await getDocs(this.col(hid, name))).docs);
    await deleteDocs((await getDocs(query(collection(db, 'invites'), where('familyId', '==', hid)))).docs);
    await deleteDocs((await getDocs(query(collection(db, 'viewers'), where('hid', '==', hid)))).docs);
  }
}
