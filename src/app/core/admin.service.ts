import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { AuthService } from './auth.service';
import { db, fbAuth } from './firebase';

/**
 * Papel de administrador. O documento `admins/{uid}` só pode ser criado pelo script
 * `scripts/create-admin.mjs` (Admin SDK) — as regras do Firestore proíbem criar pelo app.
 */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly auth = inject(AuthService);
  /** false enquanto a verificação do papel não terminou. */
  readonly checked = signal(false);
  readonly isAdmin = signal(false);
  /** Senha temporária: o painel fica bloqueado (no app e nas regras) até a troca. */
  readonly mustChange = signal(false);
  readonly ready = computed(() => this.isAdmin() && !this.mustChange());

  constructor() {
    effect(() => {
      const st = this.auth.status();
      const u = this.auth.user();
      untracked(() => {
        if (u && (st === 'mfa-setup' || st === 'ok')) void this.check(u.uid);
        else if (st === 'out') this.reset();
      });
    });
  }

  private reset() { this.checked.set(false); this.isAdmin.set(false); this.mustChange.set(false); }

  private async check(uid: string) {
    try {
      const sn = await getDoc(doc(db, 'admins', uid));
      this.isAdmin.set(sn.exists());
      this.mustChange.set(sn.exists() && sn.data()['mustChangePassword'] !== false);
    } catch {
      this.isAdmin.set(false); this.mustChange.set(false);
    }
    this.checked.set(true);
  }

  /** Troca obrigatória da senha temporária no primeiro acesso. */
  async changeTemporaryPassword(current: string, next: string) {
    const u = fbAuth.currentUser;
    if (!u?.email) throw new Error('sem usuário');
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
    await updatePassword(u, next);
    await updateDoc(doc(db, 'admins', u.uid), { mustChangePassword: false, passwordChangedAt: serverTimestamp() });
    await u.getIdToken(true);
    this.mustChange.set(false);
  }
}
