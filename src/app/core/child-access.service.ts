import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from 'firebase/auth';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { childEmail, newChildCode, newChildPin } from './child';
import { FamilyService } from './family.service';
import { db } from './firebase';

export interface ChildAccess { uid: string; kidId: string; n: string; createdAt: number }
export interface NewChildAccess { code: string; pin: string }

/** Lado dos responsáveis: cria, lista e desativa o acesso (código + PIN) de cada filho. */
@Injectable({ providedIn: 'root' })
export class ChildAccessService {
  private readonly auth = inject(AuthService);
  private readonly family = inject(FamilyService);
  readonly list = signal<ChildAccess[]>([]);
  private unsub: (() => void) | null = null;

  constructor() {
    effect(() => { const hid = this.family.householdId(); untracked(() => this.watch(hid)); });
  }

  forKid(kidId: string) { return computed(() => this.list().filter((x) => x.kidId === kidId)); }

  private watch(hid: string | null) {
    this.unsub?.(); this.unsub = null; this.list.set([]);
    if (!hid) return;
    this.unsub = onSnapshot(query(collection(db, 'viewers'), where('hid', '==', hid)), (sn) => {
      this.list.set(sn.docs.map((d) => ({ uid: d.id, kidId: d.data()['kidId'], n: d.data()['n'], createdAt: d.data()['createdAt'] })));
    }, () => this.list.set([]));
  }

  /** Gera um acesso novo e desativa os anteriores do mesmo filho. O PIN só aparece agora: não fica guardado. */
  async generate(kidId: string, kidName: string): Promise<NewChildAccess> {
    const hid = this.family.householdId(), me = this.auth.user();
    if (!hid || !me) throw new Error('sem família');
    const code = newChildCode(), pin = newChildPin();
    // App secundário: criar a conta do filho sem desconectar quem está logado.
    const app2 = initializeApp(environment.firebase, `filho-${Date.now()}`);
    try {
      const a2 = getAuth(app2);
      if (environment.useEmulators) connectAuthEmulator(a2, 'http://localhost:9099', { disableWarnings: true });
      const cred = await createUserWithEmailAndPassword(a2, childEmail(code), pin);
      const old = this.list().filter((x) => x.kidId === kidId);
      await setDoc(doc(db, 'viewers', cred.user.uid), { hid, kidId, n: kidName, createdBy: me.uid, createdAt: Date.now() });
      await signOut(a2);
      for (const o of old) await deleteDoc(doc(db, 'viewers', o.uid)).catch(() => undefined);
    } finally {
      await deleteApp(app2).catch(() => undefined);
    }
    return { code, pin };
  }

  /** Desativa o acesso: o filho deixa de ver qualquer dado imediatamente. */
  async revoke(uid: string) { await deleteDoc(doc(db, 'viewers', uid)); }
}
