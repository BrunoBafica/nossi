import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Timestamp, addDoc, collection, collectionGroup, doc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, where,
} from 'firebase/firestore';
import { AdminData, FamilyRow, familyRows, overview } from './admin-metrics';
import { AuthService } from './auth.service';
import { db } from './firebase';

const ms = (v: unknown) => (v as Timestamp | undefined)?.toMillis?.() ?? 0;
const LOG_WINDOW_DAYS = 90;

/** Leitura agregada de todo o sistema (somente administradores — regras do Firestore). */
@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private readonly auth = inject(AuthService);
  readonly data = signal<AdminData | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly now = signal(Date.now());
  readonly rows = computed<FamilyRow[]>(() => { const d = this.data(); return d ? familyRows(d, this.now()) : []; });
  readonly overview = computed(() => { const d = this.data(); return d ? overview(d, this.now()) : null; });

  async load() {
    this.loading.set(true); this.error.set('');
    try {
      const from = new Date(Date.now() - LOG_WINDOW_DAYS * 86400000).toISOString().slice(0, 10);
      const [hh, kk, ll, cc, pp, ii, aa] = await Promise.all([
        getDocs(collection(db, 'households')),
        getDocs(collectionGroup(db, 'kids')),
        getDocs(query(collectionGroup(db, 'logs'), where('date', '>=', from))),
        getDocs(collectionGroup(db, 'closings')),
        getDocs(collectionGroup(db, 'payments')),
        getDocs(collection(db, 'invites')),
        getDocs(query(collection(db, 'adminLog'), orderBy('at', 'desc'), limit(300))),
      ]);
      const hidOf = (d: { ref: { parent: { parent: { id: string } | null } } }) => d.ref.parent.parent?.id ?? '';
      this.data.set({
        households: hh.docs.map((d) => {
          const x = d.data();
          const info = (x['memberInfo'] ?? {}) as Record<string, { n?: string; e?: string }>;
          return {
            id: d.id, name: x['name'] ?? '', ownerUid: x['ownerUid'] ?? '', createdAt: ms(x['createdAt']),
            members: ((x['members'] ?? []) as string[]).map((uid) => ({ uid, n: info[uid]?.n || 'Membro', e: info[uid]?.e ?? '', owner: uid === x['ownerUid'] })),
            status: x['adminStatus'] === 'suspended' ? 'suspended' : 'active', note: x['adminNote'] ?? '',
          };
        }),
        kids: kk.docs.map((d) => ({ hid: hidOf(d), id: d.id, n: d.data()['n'], c: d.data()['c'], routines: (d.data()['r'] ?? []).length })),
        logs: ll.docs.map((d) => {
          const x = d.data();
          return {
            hid: hidOf(d), kidId: x['kidId'], date: x['date'], done: Object.keys(x['r'] ?? {}).length,
            acts: Object.values((x['a'] ?? {}) as Record<string, number>).reduce((t, n) => t + n, 0), updatedAt: ms(x['updatedAt']),
          };
        }),
        closings: cc.docs.map((d) => { const x = d.data(); return { hid: hidOf(d), kidId: x['kidId'], month: x['month'], net: x['summary']?.net ?? 0, pct: x['summary']?.pct ?? 0, closedAt: x['closedAt'] ?? 0 }; }),
        payments: pp.docs.map((d) => { const x = d.data(); return { hid: hidOf(d), kidId: x['kidId'], amount: x['amount'] ?? 0, date: x['date'] ?? '', createdAt: x['createdAt'] ?? 0 }; }),
        invites: ii.docs.map((d) => { const x = d.data(); return { email: d.id, hid: x['familyId'], familyName: x['familyName'] ?? '', createdAt: ms(x['createdAt']), expiresAt: ms(x['expiresAt']) }; }),
        audit: aa.docs.map((d) => { const x = d.data(); return { id: d.id, by: x['by'], byEmail: x['byEmail'], action: x['action'], target: x['target'], detail: x['detail'], at: ms(x['at']) }; }),
        loadedAt: Date.now(),
      });
      this.now.set(Date.now());
    } catch (e) {
      this.error.set((e as { code?: string }).code === 'failed-precondition'
        ? 'Falta criar o índice do Firestore (rode: firebase deploy --only firestore:indexes).'
        : 'Não foi possível carregar os dados (' + ((e as { code?: string }).code ?? 'erro') + ').');
    } finally { this.loading.set(false); }
  }

  private async audit(action: string, target: string, detail: string) {
    const u = this.auth.user();
    await addDoc(collection(db, 'adminLog'), { by: u?.uid ?? '', byEmail: u?.email ?? '', action, target, detail: detail.slice(0, 300), at: serverTimestamp() });
  }

  /** Suspende (somente leitura para a família) ou reativa. O motivo fica no registro de auditoria. */
  async setStatus(hid: string, status: 'active' | 'suspended', reason: string) {
    await updateDoc(doc(db, 'households', hid), { adminStatus: status, adminUpdatedAt: serverTimestamp() });
    await this.audit(status === 'suspended' ? 'suspender-familia' : 'reativar-familia', hid, reason);
    await this.load();
  }
  async setNote(hid: string, note: string) {
    await updateDoc(doc(db, 'households', hid), { adminNote: note.trim().slice(0, 500), adminUpdatedAt: serverTimestamp() });
    await this.audit('nota-familia', hid, note);
    await this.load();
  }
}
