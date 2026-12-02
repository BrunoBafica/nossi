#!/usr/bin/env node
/**
 * Cria (ou reinicia) o administrador inicial do Nossi.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json \
 *   node scripts/create-admin.mjs --email voce@exemplo.com [--project filhos-financas] [--password 'SenhaTemporaria']
 *
 * - Cria o usuário no Firebase Auth com e-mail JÁ verificado e uma senha TEMPORÁRIA
 *   (gerada aleatoriamente se você não passar --password; ela é mostrada uma única vez aqui).
 * - Grava admins/{uid} com mustChangePassword = true: no primeiro acesso a troca é obrigatória
 *   (o app bloqueia o painel e as regras do Firestore negam os dados até a troca).
 * - Se o usuário já existir, redefine a senha temporária e volta a exigir a troca.
 *
 * NUNCA coloque o arquivo da conta de serviço no Git (já está no .gitignore).
 */
import { randomInt } from 'node:crypto';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : undefined; };
const email = (arg('email') ?? '').trim().toLowerCase();
const projectId = arg('project') ?? 'filhos-financas';
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('Informe --email com um e-mail válido.'); process.exit(1); }

function tempPassword() {
  const U = 'ABCDEFGHJKLMNPQRSTUVWXYZ', L = 'abcdefghijkmnopqrstuvwxyz', N = '23456789', S = '!@#$%&*?';
  const pick = (s) => s[randomInt(s.length)];
  const all = U + L + N + S;
  const chars = [pick(U), pick(U), pick(L), pick(L), pick(N), pick(N), pick(S), pick(S)];
  while (chars.length < 18) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}
const password = arg('password') ?? tempPassword();
if (password.length < 12) { console.error('A senha temporária precisa ter pelo menos 12 caracteres.'); process.exit(1); }

initializeApp({ credential: applicationDefault(), projectId });
const auth = getAuth(), db = getFirestore();

let user;
try {
  user = await auth.getUserByEmail(email);
  await auth.updateUser(user.uid, { password, emailVerified: true, disabled: false });
  await auth.revokeRefreshTokens(user.uid);
  console.log('Usuário já existia: senha temporária redefinida.');
} catch (e) {
  if (e.code !== 'auth/user-not-found') throw e;
  user = await auth.createUser({ email, password, emailVerified: true, displayName: 'Administrador' });
  console.log('Usuário criado.');
}
await db.doc(`admins/${user.uid}`).set({ email, mustChangePassword: true, createdAt: FieldValue.serverTimestamp() });

console.log('\n==================== ADMIN INICIAL ====================');
console.log(` Projeto:          ${projectId}`);
console.log(` E-mail:           ${email}`);
console.log(` Senha temporária: ${password}`);
console.log(' (mostrada só agora — no 1º acesso o sistema obriga a troca)');
console.log('========================================================\n');
