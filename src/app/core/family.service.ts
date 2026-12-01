import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { User } from 'firebase/auth';
import {
  Timestamp, arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, onSnapshot, query,
  serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { AuthService } from './auth.service';
import { db } from './firebase';
import { FirestoreGateway } from './firestore.gateway';
import { SCHEMA_VERSION } from './models';
import { TERMS_VERSION } from './legal';

export interface PendingInvite { familyId: string; familyName: string }
export interface Member { uid: string; n: string; e: string; owner: boolean; me: boolean }
export interface InviteInfo { email: string; expiresAt: number }

const INVITE_DAYS = 7;

@Injectable({ providedIn: 'root' })
export class FamilyService {
  private readonly auth = inject(AuthService);
  private readonly gw = inject(FirestoreGateway);
  readonly status = signal<'loading' | 'none' | 'ready'>('loading');
  readonly householdId = signal<string | null>(null);
  readonly pendingInvite = signal<PendingInvite | null>(null);
  readonly error = signal('');
  readonly name = signal('');
  readonly members = signal<Member[]>([]);
  readonly invites = signal<InviteInfo[]>([]);
  readonly isOwner = signal(false);
  /** Família suspensa pela administração: somente leitura. */
  readonly suspended = signal(false);
  private unsubs: (() => void)[] = [];

  constructor() {
    effect(() => {
      const st = this.auth.status();
      const u = this.auth.user();
      untracked(() => {
        if (st === 'ok' && u) void this.load(u);
        else if (st !== 'loading') this.reset();
      });
    });
    effect(() => { const hid = this.householdId(); untracked(() => this.watch(hid)); });
  }

  private reset() {
    this.householdId.set(null); this.pendingInvite.set(null); this.status.set('loading');
    this.name.set(''); this.members.set([]); this.invites.set([]); this.isOwner.set(false); this.suspended.set(false);
  }
  private emailOf(u: User) { return (u.email ?? '').toLowerCase(); }
  private me() { const u = this.auth.user(); if (!u) throw new Error('sem usuário'); return u; }

  private async load(u: User) {
    this.status.set('loading');
    try {
      const me = await getDoc(doc(db, 'users', u.uid));
      if (me.exists()) {
        const hid = me.data()['familyId'] as string;
        try {
          if ((await getDoc(doc(db, 'households', hid))).exists()) { this.householdId.set(hid); this.status.set('ready'); return; }
        } catch { /* sem acesso: removido da família ou família excluída */ }
        await deleteDoc(doc(db, 'users', u.uid)).catch(() => undefined); // ponteiro antigo
      }
      const inv = await getDoc(doc(db, 'invites', this.emailOf(u)));
      const exp = (inv.data()?.['expiresAt'] as Timestamp | undefined)?.toMillis() ?? 0;
      this.pendingInvite.set(inv.exists() && exp > Date.now() ? { familyId: inv.data()!['familyId'], familyName: inv.data()!['familyName'] } : null);
      this.status.set('none');
    } catch (e) {
      this.error.set((e as { code?: string }).code ?? 'erro');
      this.status.set('none');
    }
  }

  /** Acompanha o documento da família (nome, membros) e os convites pendentes. */
  private watch(hid: string | null) {
    this.unsubs.forEach((u) => u()); this.unsubs = [];
    if (!hid) return;
    const uid = this.auth.user()?.uid;
    this.unsubs.push(onSnapshot(doc(db, 'households', hid), (sn) => {
      if (!sn.exists()) { void this.dropPointer(); return; }
      const d = sn.data();
      const list: string[] = d['members'] ?? [];
      if (uid && !list.includes(uid)) { void this.dropPointer(); return; }
      const info = (d['memberInfo'] ?? {}) as Record<string, { n?: string; e?: string }>;
      this.name.set(d['name'] ?? '');
      this.suspended.set(d['adminStatus'] === 'suspended');
      this.isOwner.set(d['ownerUid'] === uid);
      this.members.set(list.map((id) => ({ uid: id, n: info[id]?.n || 'Membro', e: info[id]?.e ?? '', owner: id === d['ownerUid'], me: id === uid })));
    }, () => void this.dropPointer()));
    this.unsubs.push(onSnapshot(query(collection(db, 'invites'), where('familyId', '==', hid)), (sn) => {
      this.invites.set(sn.docs.map((x) => ({ email: x.id, expiresAt: (x.data()['expiresAt'] as Timestamp)?.toMillis() ?? 0 })));
    }, () => this.invites.set([])));
  }

  /** Perdeu o acesso à família (removido ou excluída): volta para a tela de criar/entrar. */
  private async dropPointer() {
    const u = this.auth.user();
    this.unsubs.forEach((x) => x()); this.unsubs = [];
    if (u) await deleteDoc(doc(db, 'users', u.uid)).catch(() => undefined);
    this.reset();
    this.status.set('none');
  }

  private pointer(u: User) { return { familyId: '', email: this.emailOf(u), termsVersion: TERMS_VERSION, acceptedAt: Date.now() }; }

  async create(name: string) {
    const u = this.me();
    const ref = doc(collection(db, 'households'));
    const batch = writeBatch(db);
    batch.set(ref, {
      name: name.trim(), ownerUid: u.uid, members: [u.uid], schemaVersion: SCHEMA_VERSION, createdAt: serverTimestamp(),
      memberInfo: { [u.uid]: { n: u.displayName ?? '', e: this.emailOf(u) } },
    });
    batch.set(doc(db, 'users', u.uid), { ...this.pointer(u), familyId: ref.id });
    await batch.commit();
    this.householdId.set(ref.id);
    this.status.set('ready');
  }

  async join() {
    const u = this.me(), inv = this.pendingInvite();
    if (!inv) return;
    const batch = writeBatch(db);
    batch.update(doc(db, 'households', inv.familyId), { members: arrayUnion(u.uid), [`memberInfo.${u.uid}`]: { n: u.displayName ?? '', e: this.emailOf(u) } });
    batch.set(doc(db, 'users', u.uid), { ...this.pointer(u), familyId: inv.familyId });
    batch.delete(doc(db, 'invites', this.emailOf(u)));
    await batch.commit();
    this.householdId.set(inv.familyId);
    this.pendingInvite.set(null);
    this.status.set('ready');
  }

  async invite(email: string) {
    const u = this.me(), hid = this.householdId();
    if (!hid) return;
    await setDoc(doc(db, 'invites', email.trim().toLowerCase()), {
      familyId: hid, familyName: this.name(), invitedBy: u.uid, createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + INVITE_DAYS * 86400000),
    });
  }
  cancelInvite(email: string) { return deleteDoc(doc(db, 'invites', email.trim().toLowerCase())); }

  async renameFamily(name: string) {
    const hid = this.householdId();
    if (hid && name.trim()) await updateDoc(doc(db, 'households', hid), { name: name.trim() });
  }

  private async removeUid(uid: string) {
    const hid = this.householdId();
    if (!hid) return;
    await updateDoc(doc(db, 'households', hid), { members: arrayRemove(uid), [`memberInfo.${uid}`]: deleteField() });
  }
  removeMember(uid: string) { return this.removeUid(uid); }
  async leave() {
    const u = this.me();
    await this.removeUid(u.uid);
    await this.dropPointer();
  }

  /** Apaga todos os dados da família (somente o dono). */
  async deleteFamily() {
    const u = this.me(), hid = this.householdId();
    if (!hid) return;
    await this.gw.deleteAll(hid);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'households', hid));
    batch.delete(doc(db, 'users', u.uid));
    await batch.commit();
    this.unsubs.forEach((x) => x()); this.unsubs = [];
    this.reset();
    this.status.set('none');
  }

  /** Exclui a conta: apaga a família (se for dono) ou sai dela, e remove o login. */
  async deleteAccount() {
    if (this.householdId()) {
      if (this.isOwner()) {
        if (this.members().length > 1) throw new Error('owner-has-members');
        await this.deleteFamily();
      } else await this.leave();
    }
    await deleteDoc(doc(db, 'users', this.me().uid)).catch(() => undefined);
    await this.auth.deleteAccount();
  }

  async exportData(): Promise<unknown> {
    const hid = this.householdId(), u = this.me();
    if (!hid) return {};
    const h = (await getDoc(doc(db, 'households', hid))).data() ?? {};
    return {
      exportadoEm: new Date().toISOString(), usuario: { nome: u.displayName, email: u.email },
      familia: { id: hid, nome: h['name'], membros: this.members().map((m) => ({ nome: m.n, email: m.e, dono: m.owner })) },
      dados: await this.gw.exportAll(hid),
      observacao: 'Valores em centavos.',
    };
  }
}
