import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';

export interface PendingInvite { familyId: string; familyName: string }
export interface Member { uid: string; n: string; e: string; owner: boolean; me: boolean }
export interface InviteInfo { email: string; expiresAt: number }

/** Versão de demonstração (sem Firebase). */
@Injectable({ providedIn: 'root' })
export class FamilyService {
  private readonly auth = inject(AuthService);
  readonly status = signal<'loading' | 'none' | 'ready'>('ready');
  readonly householdId = signal<string | null>('demo');
  readonly pendingInvite = signal<PendingInvite | null>(null);
  readonly error = signal('');
  readonly name = signal('Família Demo');
  readonly isOwner = signal(true);
  readonly suspended = signal(false);
  readonly members = signal<Member[]>([
    { uid: 'u1', n: 'Demo', e: 'demo@exemplo.com', owner: true, me: true },
    { uid: 'u2', n: 'Maria', e: 'maria@exemplo.com', owner: false, me: false },
  ]);
  readonly invites = signal<InviteInfo[]>([{ email: 'avo@exemplo.com', expiresAt: Date.now() + 5 * 86400000 }]);

  async create(_n: string) {}
  async join() {}
  async invite(email: string) { this.invites.update((l) => [...l, { email, expiresAt: Date.now() + 7 * 86400000 }]); }
  async cancelInvite(email: string) { this.invites.update((l) => l.filter((i) => i.email !== email)); }
  async renameFamily(n: string) { this.name.set(n); }
  async removeMember(uid: string) { this.members.update((l) => l.filter((m) => m.uid !== uid)); }
  async leave() { await this.auth.logout(); }
  async deleteFamily() { await this.auth.logout(); }
  async deleteAccount() { await this.auth.deleteAccount(); }
  async exportData(): Promise<unknown> { return { demo: true }; }
}
