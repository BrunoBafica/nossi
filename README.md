# Painel de Rotina dos Filhos

> 📈 **Evolução e escalabilidade: [docs/LEVANTAMENTO-ESCALABILIDADE.md](docs/LEVANTAMENTO-ESCALABILIDADE.md)**
>
> 📘 **Configuração e operação (tudo o que exige ação manual): [docs/GUIA-DE-CONFIGURACAO.md](docs/GUIA-DE-CONFIGURACAO.md)**

Angular 22 + TypeScript + Firestore. Rotina semanal por filho, atividades remuneradas/puníveis e resultado mensal.

## Estrutura
- `src/app/core` – modelos, cálculos puros (`calc.ts`, testados), `StoreService` (signals + localStorage + Firestore)
- `src/app/features` – telas (visão geral, atividades, novo filho, filho: hoje/rotina/mês), carregadas sob demanda

## Comandos
- `npm start` – desenvolvimento
- `npm test -- --watch=false` – testes
- `npm run build` – build de produção em `dist/rotina-filhos/browser`

## Deploy
Push na `main` roda testes, build e publica no Firebase Hosting (secret `FIREBASE_SERVICE_ACCOUNT`).

## Comandos extras
- `npm run lint` · `npm test -- --watch=false` · `npm run test:rules` (emulador; precisa de Java)
- `npm run emulators` + `npm run start:emu` — desenvolvimento local sem tocar a produção
- `npm run build:demo` — versão de demonstração (sem Firebase) · `npm run build:staging`

## Autenticação e modelo de dados
- Firebase Auth com e-mail/senha (mín. 10 caracteres, letras e números), **verificação de e-mail obrigatória** e redefinição de senha.
- Multi-família: `households/{id}` (membros), `households/{id}/kids`, `settings/config`, `logs/{kidId_data}`, `closings/{kidId_AAAA-MM}` (meses fechados, imutáveis), `payments/{id}`; `users/{uid}` aponta para a família; `invites/{email}` convida novos membros (validade de 7 dias). Valores em **centavos inteiros**.
- `firestore.rules` só libera dados a membros com e-mail verificado.
- Em tempo real ficam os últimos 90 dias (+45 à frente) e o mês visível.

## Verificação em duas etapas (TOTP)
Obrigatória: depois de confirmar o e-mail, o usuário cadastra um app autenticador; nos próximos logins o app pede o código de 6 dígitos.
Requer o **Identity Platform** (upgrade do Firebase Auth) com TOTP habilitado — veja custos e passos no guia.

## Configuração no Firebase (uma vez)
0. Authentication → Configurações → fazer upgrade para Identity Platform; em Método de login → Autenticação multifator, habilitar **TOTP**.
1. Authentication → habilitar **E-mail/senha**; em Configurações, ativar a política de senha e a proteção contra enumeração de e-mails.
2. Authentication → Domínios autorizados: adicionar o domínio de produção.
3. `firebase deploy --only firestore:rules`.
4. Depois de importar os dados antigos, remover do `firestore.rules` o bloco `match /families/{code}`.


## Painel de administrador
Rota `/admin` — visão de todo o sistema (famílias, usuários, convites, financeiro, auditoria). Admin inicial criado por `scripts/create-admin.mjs`, com troca de senha obrigatória no primeiro acesso. Detalhes e passos manuais: `docs/GUIA-DE-CONFIGURACAO.md`, seção 19. Na demo, entre com `admin@nossi.demo`.
