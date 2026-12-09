import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { AuthService } from './auth.service';
import { closingKey, getLog } from './calc';
import { initialState } from './constants';
import { db } from './firebase';
import { AppState, Closing, DayLog, Kid, Payment, Separation } from './models';

export interface ViewerLink { hid: string; kidId: string; n: string }

/**
 * Lado do filho: lê só os dados do próprio filho (as regras do Firestore garantem isso)
 * e só pode marcar as próprias tarefas de hoje.
 */
@Injectable({ providedIn: 'root' })
export class ViewerService {
  private readonly auth = inject(AuthService);
  readonly status = signal<'loading' | 'ready' | 'revoked' | 'error'>('loading');
  readonly link = signal<ViewerLink | null>(null);
  readonly state = signal<AppState>(initialState());
  readonly kid = computed<Kid | undefined>(() => this.state().kids[0]);
  private unsubs: (() => void)[] = [];

  constructor() {
    effect(() => {
      const u = this.auth.user();
      const child = this.auth.isChild();
      untracked(() => { if (child && u) void this.start(u.uid); else this.stop(); });
    });
  }

  private stop() {
    this.unsubs.forEach((x) => x()); this.unsubs = [];
    this.link.set(null); this.state.set(initialState()); this.status.set('loading');
  }

  private async start(uid: string) {
    this.stop();
    try {
      const sn = await getDoc(doc(db, 'viewers', uid));
      if (!sn.exists()) { this.status.set('revoked'); return; }
      const l: ViewerLink = { hid: sn.data()['hid'], kidId: sn.data()['kidId'], n: sn.data()['n'] };
      this.link.set(l);
      const base = (name: string) => collection(db, 'households', l.hid, name);
      const mine = (name: string) => query(base(name), where('kidId', '==', l.kidId));
      const err = () => this.status.set('revoked');
      const patch = (fn: (s: AppState) => void) => this.state.update((s) => { const n = { ...s }; fn(n); return n; });
      this.unsubs.push(
        onSnapshot(doc(db, 'households', l.hid, 'kids', l.kidId), (d) => {
          if (!d.exists()) { this.status.set('revoked'); return; }
          const x = d.data();
          patch((s) => { s.kids = [{ id: d.id, n: x['n'], c: x['c'], r: x['r'] ?? [], rv: x['rv'], vac: x['vac'], o: x['o'] }]; });
          this.status.set('ready');
        }, err),
        onSnapshot(doc(db, 'households', l.hid, 'settings', 'config'), (d) => {
          const x = d.data();
          patch((s) => { s.acts = x?.['acts'] ?? []; s.bonus = x?.['bonus'] ?? 0; });
        }, err),
        onSnapshot(mine('logs'), (q) => {
          const rec: Record<string, DayLog> = {};
          for (const d of q.docs) { const x = d.data(); rec[`${x['kidId']}|${x['date']}`] = { r: x['r'] ?? {}, a: x['a'] ?? {} }; }
          patch((s) => { s.log = rec; });
        }, err),
        onSnapshot(mine('closings'), (q) => {
          const rec: Record<string, Closing> = {};
          for (const d of q.docs) { const x = d.data(); rec[closingKey(x['kidId'], x['month'])] = { kidId: x['kidId'], month: x['month'], summary: x['summary'], byAct: x['byAct'] ?? [], closedAt: x['closedAt'], closedBy: x['closedBy'] }; }
          patch((s) => { s.closings = rec; });
        }, err),
        onSnapshot(mine('payments'), (q) => {
          const list: Payment[] = q.docs.map((d) => { const x = d.data(); return { id: d.id, kidId: x['kidId'], amount: x['amount'], date: x['date'], note: x['note'] ?? '', by: x['by'], createdAt: x['createdAt'] }; });
          patch((s) => { s.payments = list.sort((a, b) => b.date.localeCompare(a.date)); });
        }, err),
        onSnapshot(mine('separations'), (q) => {
          const list: Separation[] = q.docs.map((d) => { const x = d.data(); return { id: d.id, kidId: x['kidId'], month: x['month'], kind: x['kind'], amount: x['amount'], date: x['date'], by: x['by'], createdAt: x['createdAt'] }; });
          patch((s) => { s.separations = list; });
        }, err),
      );
    } catch {
      this.status.set('error');
    }
  }

  isClosed(date: string) { const k = this.kid(); return !!k && !!this.state().closings[closingKey(k.id, date.slice(0, 7))]; }

  /** Marca ou desmarca uma tarefa de hoje (ou de ontem, na virada do dia). Não mexe em ganhos nem descontos. */
  async toggleTask(date: string, itemId: string): Promise<boolean> {
    const l = this.link(), u = this.auth.user();
    if (!l || !u || this.isClosed(date)) return false;
    const cur = getLog(this.state(), l.kidId, date);
    const r = { ...cur.r };
    if (r[itemId]) delete r[itemId]; else r[itemId] = 1;
    await setDoc(doc(db, 'households', l.hid, 'logs', `${l.kidId}_${date}`), { kidId: l.kidId, date, r, a: cur.a, updatedBy: u.uid, updatedAt: serverTimestamp() });
    return true;
  }
}
