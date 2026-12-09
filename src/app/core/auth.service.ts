import { Injectable, computed, signal } from '@angular/core';
import {
  applyActionCode, confirmPasswordReset, verifyPasswordResetCode,
  MultiFactorResolver, TotpMultiFactorGenerator, TotpSecret, User, createUserWithEmailAndPassword,
  deleteUser, getMultiFactorResolver, multiFactor, onAuthStateChanged, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updateProfile,
} from 'firebase/auth';
import { childEmail, isChildEmail } from './child';
import { fbAuth } from './firebase';

export type AuthStatus = 'loading' | 'out' | 'unverified' | 'mfa-setup' | 'ok';

export function authMessage(e: unknown): string {
  switch ((e as { code?: string })?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'E-mail ou senha incorretos.';
    case 'auth/email-already-in-use': return 'Este e-mail já está cadastrado.';
    case 'auth/weak-password': return 'Senha fraca demais.';
    case 'auth/invalid-email': return 'E-mail inválido.';
    case 'auth/too-many-requests': return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    case 'auth/invalid-verification-code': return 'Código inválido ou expirado. Tente o código atual do app.';
    case 'auth/requires-recent-login': return 'Por segurança, saia e entre de novo para continuar.';
    case 'auth/network-request-failed': return 'Sem conexão com a internet.';
    default: return 'Não foi possível concluir. Tente novamente.';
  }
}

/** Mínimo de 10 caracteres, com letras e números. */
export function passwordProblem(p: string): string | null {
  if (p.length < 10) return 'A senha precisa ter pelo menos 10 caracteres.';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Use letras e números na senha.';
  return null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly user = signal<User | null>(null);
  readonly ready = signal(false);
  private readonly verified = signal(false);
  private readonly enrolled = signal(false);
  /** Preenchido quando o login exige o segundo fator. */
  readonly mfaResolver = signal<MultiFactorResolver | null>(null);

  /** Conta de filho (visualizador): entra com código + PIN, sem e-mail verificado nem 2FA. */
  readonly isChild = computed(() => isChildEmail(this.user()?.email));

  readonly status = computed<AuthStatus>(() => {
    if (!this.ready()) return 'loading';
    if (!this.user()) return 'out';
    if (!this.verified()) return 'unverified';
    return this.enrolled() ? 'ok' : 'mfa-setup';
  });

  constructor() {
    onAuthStateChanged(fbAuth, (u) => {
      this.user.set(u);
      this.verified.set(!!u?.emailVerified);
      this.enrolled.set(!!u && multiFactor(u).enrolledFactors.length > 0);
      if (u) this.mfaResolver.set(null);
      this.ready.set(true);
    });
  }

  async register(name: string, email: string, password: string) {
    const cred = await createUserWithEmailAndPassword(fbAuth, email, password);
    await updateProfile(cred.user, { displayName: name.trim() });
    await sendEmailVerification(cred.user);
  }
  /** Retorna 'mfa' quando falta o código do autenticador. */
  async login(email: string, password: string): Promise<'ok' | 'mfa'> {
    try {
      await signInWithEmailAndPassword(fbAuth, email, password);
      return 'ok';
    } catch (e) {
      if ((e as { code?: string }).code === 'auth/multi-factor-auth-required') {
        this.mfaResolver.set(getMultiFactorResolver(fbAuth, e as never));
        return 'mfa';
      }
      throw e;
    }
  }

  /** Login do filho: código + PIN. */
  async loginChild(code: string, pin: string) { await signInWithEmailAndPassword(fbAuth, childEmail(code), pin); }

  async completeMfaLogin(code: string) {
    const r = this.mfaResolver();
    const hint = r?.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
    if (!r || !hint) throw new Error('sem desafio');
    await r.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code));
  }
  cancelMfa() { this.mfaResolver.set(null); }

  /** Inicia o cadastro do autenticador (TOTP). */
  async startTotpEnrollment(): Promise<TotpSecret> {
    const u = fbAuth.currentUser;
    if (!u) throw new Error('sem usuário');
    return TotpMultiFactorGenerator.generateSecret(await multiFactor(u).getSession());
  }
  async finishTotpEnrollment(secret: TotpSecret, code: string) {
    const u = fbAuth.currentUser;
    if (!u) throw new Error('sem usuário');
    await multiFactor(u).enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret, code), 'Autenticador');
    await u.reload();
    await u.getIdToken(true);
    this.enrolled.set(multiFactor(u).enrolledFactors.length > 0);
  }
  resetPassword(email: string) { return sendPasswordResetEmail(fbAuth, email); }
  logout() { return signOut(fbAuth); }
  /** Exclui a conta de login (exige login recente). */
  async deleteAccount() {
    const u = fbAuth.currentUser;
    if (u) await deleteUser(u);
  }

  /** Links dos e-mails (página /acao): confirmar e-mail e redefinir senha. */
  verifyEmailCode(code: string) { return applyActionCode(fbAuth, code); }
  checkResetCode(code: string) { return verifyPasswordResetCode(fbAuth, code); }
  confirmReset(code: string, password: string) { return confirmPasswordReset(fbAuth, code, password); }

  resendVerification() {
    const u = fbAuth.currentUser;
    return u ? sendEmailVerification(u) : Promise.resolve();
  }

  /** Recarrega o usuário; ao verificar, renova o token (as regras do Firestore leem email_verified do token). */
  async refresh() {
    const u = fbAuth.currentUser;
    if (!u) return;
    await u.reload();
    if (u.emailVerified) await u.getIdToken(true);
    this.verified.set(u.emailVerified);
  }
}
