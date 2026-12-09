import { Injectable, computed, signal } from '@angular/core';
import { isChildEmail } from '../core/child';
import { MultiFactorResolver, TotpSecret, User } from 'firebase/auth';

export type AuthStatus = 'loading' | 'out' | 'unverified' | 'mfa-setup' | 'ok';
export const authMessage = (_e: unknown) => 'Não foi possível concluir (demonstração).';
export function passwordProblem(p: string): string | null {
  if (p.length < 10) return 'A senha precisa ter pelo menos 10 caracteres.';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Use letras e números na senha.';
  return null;
}

/** Versão de demonstração: simula o fluxo de login/2FA sem Firebase. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly user = signal<User | null>({ uid: 'u1', email: 'demo@exemplo.com', displayName: 'Demo' } as User);
  readonly ready = signal(true);
  readonly status = signal<AuthStatus>('ok');
  readonly mfaResolver = signal<MultiFactorResolver | null>(null);
  readonly isChild = computed(() => isChildEmail(this.user()?.email));
  async loginChild(code: string, _pin: string) { this.user.set({ uid: 'crianca', email: `${code.toLowerCase()}@kids.nossi.app`, displayName: 'Filho' } as User); this.status.set('ok'); }

  async register(n: string, email: string, _p: string) { this.user.set({ uid: 'u1', email, displayName: n } as User); this.status.set('unverified'); }
  async login(email: string, _p: string): Promise<'ok' | 'mfa'> { this.user.set({ uid: 'u1', email, displayName: 'Demo' } as User); this.status.set('ok'); return 'ok'; }
  async completeMfaLogin(_c: string) { this.status.set('ok'); }
  cancelMfa() { this.mfaResolver.set(null); }
  async startTotpEnrollment(): Promise<TotpSecret> {
    return {
      secretKey: 'DEMO7XQPLK2FAKEY',
      generateQrCodeUrl: (a?: string, i?: string) => `otpauth://totp/${i}:${a}?secret=DEMO7XQPLK2FAKEY&issuer=${i}`,
    } as unknown as TotpSecret;
  }
  async finishTotpEnrollment(_s: TotpSecret, _c: string) { this.status.set('ok'); }
  async resetPassword(_e: string) {}
  async logout() { this.status.set('out'); }
  async deleteAccount() { this.status.set('out'); }
  async resendVerification() {}
  async verifyEmailCode(_code: string) {}
  async checkResetCode(_code: string) { return 'voce@exemplo.com'; }
  async confirmReset(_code: string, _password: string) {}
  async refresh() { if (this.status() === 'unverified') this.status.set('mfa-setup'); }
}
