/** Acesso do filho: conta do Firebase com e-mail interno `<código>@kids.nossi.app` e PIN como senha. */
export const CHILD_DOMAIN = 'kids.nossi.app';
export const childEmail = (code: string) => `${code.trim().toLowerCase()}@${CHILD_DOMAIN}`;
export const isChildEmail = (e: string | null | undefined) => (e ?? '').toLowerCase().endsWith(`@${CHILD_DOMAIN}`);

// Sem letras parecidas (0/o, 1/l/i) para ninguém errar ao digitar.
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const rnd = (n: number) => { const b = new Uint32Array(n); crypto.getRandomValues(b); return b; };

/** Código aleatório de 10 caracteres (~50 bits): é o "usuário" do filho e não dá para adivinhar. */
export const newChildCode = () => Array.from(rnd(10), (x) => ALPHA[x % ALPHA.length]).join('');
/** PIN de 6 dígitos (mínimo que o Firebase aceita como senha). */
export const newChildPin = () => Array.from(rnd(6), (x) => String(x % 10)).join('');

export function childAuthMessage(e: unknown): string {
  switch ((e as { code?: string })?.code) {
    case 'auth/too-many-requests': return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
    case 'auth/network-request-failed': return 'Sem conexão com a internet.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email': return 'Código ou PIN incorretos.';
    default: return 'Não deu para entrar. Tente de novo.';
  }
}
