# Levantamento: o que melhorar para tornar o projeto escalável

Data-base: 25/11/2026 · Versão analisada: Angular 22 + Firebase (Auth, Firestore, Hosting).
**Escalar** aqui significa três coisas: (1) **mais famílias** sem custo e desempenho degradarem, (2) **mais pessoas/código** sem o projeto virar bagunça, (3) **mais responsabilidade** (dados de crianças, dinheiro, segurança, LGPD).

Legenda — Prioridade: **P0** fazer antes de abrir para outras famílias · **P1** logo depois · **P2** quando crescer. Esforço: **S** (horas) · **M** (dias) · **L** (semanas).

---

## 1. Resumo executivo

| Área | Situação hoje | Maior risco | Primeira ação |
|------|---------------|-------------|---------------|
| Segurança | Auth + e-mail verificado + 2FA (no app) + regras por família | 2FA não exigido nas regras; regras sem validação de formato | Exigir 2FA nas regras; validar schema (P0) |
| Dados / custo | Todos os registros de 13 meses lidos ao abrir | Leituras crescem com filhos × dias; custo por família | Carregar só o mês visível; resumos mensais (P0/P1) |
| Dinheiro | Valores em `number` (ponto flutuante) | Erros de arredondamento; sem fechamento mensal | Centavos inteiros + fechamento mensal imutável (P0) |
| LGPD / menores | Sem política, sem exportar/excluir dados | Dados de crianças exigem base legal e cuidados | Política, consentimento, exportar/excluir conta (P0) |
| Qualidade | 11 testes (cálculos e telas) | Regras, store e fluxos sem teste; sem e2e | Testes de regras + e2e (P1) |
| Operação | Um único ambiente (produção) | Mudança quebra todo mundo; sem monitoramento | dev/staging/prod + monitoramento (P1) |
| Produto | Pais usam; sem papéis, notificações ou pagamentos | Não atende “vários cuidadores/filho com acesso” | Papéis + notificações (P1/P2) |

---

## 2. Segurança e privacidade

| # | Item | Hoje | Recomendação | Prior. | Esf. |
|---|------|------|--------------|:-----:|:----:|
| S1 | 2FA só no app | Quem chamar a API direto passa só com e-mail/senha | Descomentar `sign_in_second_factor == 'totp'` em `firestore.rules` após testar (guia, seção 5) | P0 | S |
| S2 | Regras sem validação de dados | Qualquer membro grava qualquer formato/tamanho em `kids`, `logs`, `settings` | Validar campos, tipos e limites (ex.: nome ≤ 60, ≤ 40 tarefas, valores ≥ 0 e ≤ teto) nas regras | P0 | M |
| S3 | Testes de regras | Não existem | `@firebase/rules-unit-testing` + emulador no CI (casos: não-membro, não verificado, convite de outro e-mail) | P0 | M |
| S4 | Convites | Sem expiração; um convite por e-mail; sem lista | Campo `expiresAt` (7 dias) validado nas regras; tela de convites pendentes com cancelar | P1 | S |
| S5 | Membros | Sem lista, sem remover, sem sair, sem transferir dono | Guardar `memberInfo` (nome/e-mail) no household; remover/sair; transferência de propriedade | P1 | M |
| S6 | Recuperação do 2FA | Só via Admin SDK | Códigos de recuperação (gerados e guardados em hash) ou segundo fator alternativo; tela “trocar autenticador” | P1 | M |
| S7 | App Check | Não configurado | Ativar App Check (reCAPTCHA Enterprise) para Firestore/Auth e impor depois de medir | P1 | M |
| S8 | Cabeçalhos HTTP | Adicionados no `firebase.json` (nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy) | Evoluir para **CSP** estrita (precisa liberar domínios do Firebase) e testar | P1 | M |
| S9 | Dependências | Sem verificação automática | Dependabot + `npm audit` no CI; fixar versões com `package-lock` | P1 | S |
| S10 | Abuso | Sem limite de convites/gravações | Regras com limites; Cloud Functions com rate limit para convites; alertas de uso anormal | P2 | M |
| S11 | Auditoria | Registros não dizem *quem* marcou nem *quando* | `updatedBy`/`updatedAt` em `logs` e `kids`; histórico de alterações sensíveis (valores, atividades) | P1 | M |
| S12 | Segredos | Service account em secret do GitHub | Preferir Workload Identity Federation (sem chave JSON de longa duração) | P2 | M |

## 3. LGPD e dados de crianças (jurídico/produto)

O sistema guarda **dados de menores** (nome, rotina, comportamento, valores). Isso pede cuidado extra (LGPD, art. 14: melhor interesse da criança; consentimento do responsável).

| # | Item | Recomendação | Prior. | Esf. |
|---|------|--------------|:-----:|:----:|
| L1 | Política de privacidade e termos de uso | Redigir (com apoio jurídico) e exibir no cadastro com aceite registrado (data/versão) | P0 | M |
| L2 | Minimização | Usar só nome/apelido do filho; não pedir data de nascimento, foto, escola | P0 | S |
| L3 | Exportar dados | Botão “Baixar meus dados” (JSON/CSV de toda a família) | P0 | M |
| L4 | Excluir conta/família | Exclusão completa (Auth + Firestore + subcoleções) com confirmação; Cloud Function de apagar em cascata | P0 | M |
| L5 | Retenção | Definir por quanto tempo guardar (ex.: apagar famílias inativas após X meses) com aviso | P2 | M |
| L6 | Localização dos dados | Escolher região do Firestore (ex.: `southamerica-east1`) **na criação do banco — não dá para mudar depois** | P0 | S |
| L7 | Encarregado/contato | Definir canal de privacidade (e-mail) e processo de resposta a titulares | P1 | S |

## 4. Modelo de dados e custos (Firestore)

| # | Item | Hoje | Recomendação | Prior. | Esf. |
|---|------|------|--------------|:-----:|:----:|
| D1 | Leitura excessiva | Listener em **todos os logs de 13 meses** | Ouvir só o mês visível (e o anterior); carregar sob demanda ao navegar. Corta leituras em >90% | P0 | M |
| D2 | Um documento por filho/dia | Ótimo p/ concorrência, mas caro em leituras | Opção: **um documento por filho/mês** com mapa de dias (≈30× menos leituras; atenção a 1 MB e a conflitos) — decidir com medição | P1 | M |
| D3 | Resumos mensais | Calculados no cliente a cada abertura | Cloud Function grava `summaries/{filho_AAAA-MM}` (percentual, ganhos, descontos, dias 100%). Dashboard lê só resumos | P1 | M |
| D4 | Dinheiro em ponto flutuante | `number` (R$ 0,1 + 0,2 ≠ 0,3) | Guardar **centavos inteiros** em tudo; formatar só na tela | P0 | M |
| D5 | Fechamento do mês | Saldo recalculado sempre; mudar uma atividade antiga reescreve o passado | Fechar o mês: grava resumo **imutável** com os valores da época; atividades versionadas (valor vigente na data) | P0 | M |
| D6 | Pagamentos | Não existe | Livro-caixa (`ledger`): saldo acumulado, pagamentos feitos, ajustes manuais (é o “financeiro” do projeto) | P1 | L |
| D7 | Rotina como array no doc do filho | Última gravação vence (dois pais editando juntos) | Subcoleção `routine/{itemId}` ou transações com versão (`rev`) | P1 | M |
| D8 | IDs | Aleatório curto (já melhorado com `crypto`) | UUID completo ou ID do Firestore | P2 | S |
| D9 | Versão do esquema | Sem campo de versão | `schemaVersion` em `households` + migrações idempotentes (Cloud Function/script) | P1 | M |
| D10 | Apagar filho | Remove só registros carregados | Função de limpeza em cascata (ou “arquivar” em vez de apagar, com lixeira de 30 dias) | P1 | M |
| D11 | Fuso horário | Usa o fuso do aparelho | Campo `timezone` na família; datas sempre calculadas nele | P1 | S |
| D12 | Índices e cotas | Sem monitoramento | Alertas de orçamento no Google Cloud; revisar painel de uso do Firestore mensalmente | P1 | S |
| D13 | Backup | Nenhum | Exportação agendada do Firestore (ou PITR) + teste de restauração | P0 | M |

**Estimativa de leitura (para dimensionar):** ao abrir o app, hoje ≈ (filhos × dias com registro nos 13 meses). Uma família com 3 filhos e ~250 dias úteis/ano lê da ordem de 600–900 documentos na primeira abertura (o cache offline reduz as seguintes). Com D1 + D3, isso cai para algumas dezenas. Confira preços e cota gratuita vigentes antes de decidir o plano.

## 5. Arquitetura do código

| # | Item | Hoje | Recomendação | Prior. | Esf. |
|---|------|------|--------------|:-----:|:----:|
| A1 | `StoreService` concentra tudo | Estado + escrita + sincronização em uma classe | Separar em **repositórios** (`KidsRepo`, `LogsRepo`, `ConfigRepo`) atrás de interfaces (ports); store só orquestra | P1 | M |
| A2 | Demo via `fileReplacements` | Cópias de 3 serviços para a demonstração | Trocar por **tokens de injeção** (`DATA_SOURCE`, `AUTH_PORT`) com provedores diferentes por ambiente: elimina duplicação | P1 | M |
| A3 | Ambientes | Config do Firebase fixa no código | `environments` + projetos Firebase `dev`, `staging`, `prod`; `firebase use` por alias; config injetada no build | P0 | M |
| A4 | Camadas por domínio | `core/` e `features/` simples | Organizar por domínio (`family`, `kids`, `routine`, `finance`, `auth`) com fronteiras claras (lint de importação — ex.: Nx/`eslint-plugin-boundaries`) | P2 | M |
| A5 | Tamanho do bundle | ~940 kB inicial (Firebase) | Carregar Auth/Firestore sob demanda por rota; medir com `source-map-explorer`; meta < 500 kB | P1 | M |
| A6 | Lint/format | Só Prettier | ESLint (`@angular-eslint`) + regras de acessibilidade de template; `lint` obrigatório no CI | P1 | S |
| A7 | Estado | Signals no serviço | Suficiente agora; se crescer, adotar `@ngrx/signals` com entidades | P2 | M |
| A8 | Erros e feedback | Mensagem de erro genérica | Camada de erros tipados + toasts/estado vazio/carregando em todas as telas | P1 | M |
| A9 | Internacionalização | Só pt-BR, moeda BRL fixa | Angular i18n + moeda/locale por família (para outros países) | P2 | M |
| A10 | Acessibilidade | Rótulos e foco básicos | Auditoria WCAG 2.1 AA (axe + teste manual com leitor de tela, contraste, navegação por teclado) | P1 | M |

## 6. Qualidade, testes e CI/CD

| # | Item | Hoje | Recomendação | Prior. | Esf. |
|---|------|------|--------------|:-----:|:----:|
| Q1 | Cobertura | 11 testes: cálculos (8) + telas com dados de exemplo (3) | Metas: ≥ 80% em `core/`; testes do store com emulador do Firestore | P1 | M |
| Q2 | Testes de regras | Nenhum | Ver S3 | P0 | M |
| Q3 | End-to-end | Nenhum | Playwright com emuladores (Auth + Firestore): cadastro → e-mail → 2FA → família → convite → marcar tarefa | P1 | L |
| Q4 | CI | Testes + build + deploy | Acrescentar lint, `npm audit`, build de **demo**, relatório de cobertura, bloqueio de merge | P1 | S |
| Q5 | Preview por PR | Não existe | Canais de pré-visualização do Hosting por pull request | P2 | S |
| Q6 | Release | Deploy direto na `main` | Fluxo: PR → staging → aprovação → produção; versionamento semântico e changelog | P1 | M |
| Q7 | Regras no deploy | Manual | Incluir `firebase deploy --only firestore:rules` no pipeline (com o emulador testando antes) | P1 | S |
| Q8 | Infra como código | `firebase.json` + regras | Adicionar `firestore.indexes.json`; opcionalmente Terraform para projeto/IAM/alertas | P2 | M |

## 7. Observabilidade e operação

| # | Item | Recomendação | Prior. | Esf. |
|---|------|--------------|:-----:|:----:|
| O1 | Erros no front | Sentry (ou Cloud Error Reporting) com *source maps* privados | P1 | S |
| O2 | Desempenho | Firebase Performance Monitoring; metas de LCP/INP | P2 | S |
| O3 | Métricas de produto | Analytics com consentimento (sem dados de crianças): ativação, retenção, funis | P2 | M |
| O4 | Alertas | Orçamento/uso do Firestore, falhas de Auth, picos de `permission-denied` | P1 | S |
| O5 | Runbook | Documento de incidentes: perda de 2FA, restauração de backup, revogar sessão, bloquear usuário | P1 | S |
| O6 | Status e suporte | Canal de suporte (e-mail) e página de status simples | P2 | S |

## 8. Produto (o que a escala exige)

| # | Item | Descrição | Prior. | Esf. |
|---|------|-----------|:-----:|:----:|
| P1 | Papéis | Dono, responsável, **filho (somente ver/marcar)**, avô/cuidador (limitado); regras por papel | P1 | L |
| P2 | Acesso do filho | Login simplificado (PIN) ou perfil dentro do aparelho dos pais; vê só o próprio painel | P1 | L |
| P3 | Notificações | Lembretes de rotina e resumo semanal (FCM + e-mail); preferências por pessoa | P2 | L |
| P4 | PWA | Manifesto, ícones, *service worker* e botão “instalar” (hoje só cache offline do Firestore) | P1 | M |
| P5 | Relatórios | PDF mensal por filho; histórico anual; comparativo (com cuidado para não expor uma criança contra a outra) | P2 | M |
| P6 | Metas e recompensas | Meta mensal, conquistas, recompensas não monetárias | P2 | M |
| P7 | Modelos de rotina | Biblioteca de rotinas por idade e importação/exportação | P2 | M |
| P8 | Planos e cobrança | Se virar produto: plano grátis/pago (Stripe/Pix), limites por plano (filhos, histórico), tela de assinatura | P2 | L |
| P9 | Onboarding | Tour inicial, rotina-modelo por idade, dados de exemplo | P1 | S |
| P10 | Multi-dispositivo | Detecção de conflito visível (“alterado por outro membro”) | P2 | M |

---

## 9. Roadmap sugerido

**Fase 0 — Antes de abrir para outras famílias (≈ 3–5 semanas)**
S1, S2, S3, D1, D4, D5, D13, L1–L4, L6, A3.
*Saída:* seguro, barato por família, valores corretos e conforme a LGPD.

**Fase 1 — Base sólida (≈ 4–6 semanas)**
S4–S9, S11, D2/D3, D7, D9–D12, A1, A2, A5, A6, A8, A10, Q1, Q3, Q4, Q6, Q7, O1, O4, O5, P4, P9, L7.
*Saída:* testado de ponta a ponta, observável, pronto para crescer com segurança.

**Fase 2 — Produto e crescimento**
P1–P3, D6, P5–P8, S10, S12, A4, A7, A9, O2, O3, Q5, Q8, L5.

## 10. Status de implementação (25/11/2026)

Legenda: ✅ feito · 🟡 parcial · ⬜ não feito · 🔵 depende de decisão sua.
**Importante:** o código foi compilado, passou no lint e nos 27 testes automáticos, mas as **regras do Firestore e seus testes (`npm run test:rules`) não puderam ser executados no ambiente de desenvolvimento** (sem o emulador). Rode-os antes de publicar as regras (guia, seção 12.2).

| ID | Item | Status | Observação |
|----|------|:------:|------------|
| S1 | 2FA nas regras | 🟡 | Linha pronta e documentada; **não ativada por padrão** (ativar após testar). |
| S2 | Validação de dados nas regras | ✅ | Tipos, tamanhos, campos permitidos, limites de valor. Validação profunda de listas não é possível em regras. |
| S3 | Testes das regras | 🟡 | Escritos (15+ casos); **não executados aqui**. Job no CI. |
| S4 | Convites | ✅ | Validade de 7 dias (checada nas regras), lista e cancelamento. |
| S5 | Membros | 🟡 | Lista, remover, sair. **Transferir propriedade: ⬜.** |
| S6 | Recuperação do 2FA | ⬜ | Segue via Admin SDK (guia, seção 7). |
| S7 | App Check | ⬜ | |
| S8 | Cabeçalhos / CSP | 🟡 | Cabeçalhos ativos; CSP em modo **somente relatório** (promover após observar). |
| S9 | Dependências | ✅ | Dependabot + `npm audit` no CI (informativo). |
| S10 | Anti-abuso | ⬜ | |
| S11 | Auditoria | ✅ | `updatedBy`/`updatedAt` em filhos, registros e configuração; autor em fechamentos e pagamentos. |
| S12 | Segredos do deploy | ⬜ | Segue com chave JSON. |
| L1 | Política/termos | 🟡 | **Modelos-base**; precisa preencher o controlador e revisar com profissional. |
| L2 | Minimização | ✅ | Só nome/apelido do filho; texto orienta. |
| L3 | Exportar dados | ✅ | Conta → Baixar meus dados (JSON). |
| L4 | Excluir família/conta | ✅ | Zona de perigo, com confirmação. Exclusão da conta exige login recente. |
| L5 | Retenção | ⬜ | |
| L6 | Região do banco | 🔵 | Decisão sua (não muda depois). |
| L7 | Canal de privacidade | 🟡 | Campo de e-mail no `legal.ts` (você preenche). |
| D1 | Leitura excessiva | ✅ | Janela de 90 dias + mês visível (antes: 13 meses). |
| D2 | Doc por filho/mês | ⬜ | Avaliar após medir uso real. |
| D3 | Resumos no servidor | 🟡 | Fechamentos funcionam como resumo mensal gravado pelo app; Cloud Functions ⬜ (exige plano pago). |
| D4 | Centavos | ✅ | Tudo em inteiros; importação do app antigo converte. |
| D5 | Fechamento do mês | ✅ | Imutável nas regras; bloqueio de edição no app. Bloqueio dos registros diários **no servidor**: ⬜. |
| D6 | Pagamentos | ✅ | Livro-caixa simples por filho (saldo a pagar). |
| D7 | Rotina como array | ⬜ | Edição simultânea da rotina: última gravação vence. |
| D8 | IDs | ✅ | Gerados com `crypto` (12 caracteres). |
| D9 | Versão do esquema | 🟡 | Campo `schemaVersion` gravado; sem framework de migração. |
| D10 | Apagar filho | 🟡 | Igual a antes (só registros carregados); exclusão da família apaga tudo. |
| D11 | Fuso horário | ⬜ | |
| D12 | Alertas de custo | 🟡 | Orientação no guia (configuração é sua). |
| D13 | Backup | 🟡 | Procedimento documentado (guia, seção 13); ativação é sua. |
| A1 | Separar o store | ✅ | Porta `DataGateway` + implementação Firestore; store só orquestra. |
| A2 | Demo sem duplicação | 🟡 | Store e telas são os mesmos na demo; só 6 módulos de infraestrutura são trocados no build. |
| A3 | Ambientes | ✅ | `environments` (produção, desenvolvimento/emuladores, staging-modelo). Projeto de staging: criar (guia, seção 14). |
| A4 | Organização por domínio | ⬜ | |
| A5 | Tamanho do bundle | ⬜ | Medir e reduzir (carregar Firebase sob demanda). |
| A6 | Lint | ✅ | ESLint + acessibilidade de template; obrigatório no CI. |
| A7 | Estado (NgRx Signals) | ⬜ | Não necessário ainda. |
| A8 | Erros e feedback | ✅ | Avisos (toasts), mensagens claras, estados vazios. |
| A9 | Internacionalização | ⬜ | |
| A10 | Acessibilidade | 🟡 | Rótulos, foco e Esc nos diálogos, regras de lint; **sem auditoria WCAG completa**. |
| Q1 | Cobertura de testes | 🟡 | 27 testes; sem meta de cobertura. |
| Q2 | Testes de regras | 🟡 | Ver S3. |
| Q3 | End-to-end | ⬜ | |
| Q4 | CI | ✅ | Lint, testes, build (prod e demo), auditoria, regras, deploy condicionado. |
| Q5 | Preview por PR | ⬜ | |
| Q6 | Fluxo de release | 🟡 | Deploy só se tudo passar; staging é manual. |
| Q7 | Deploy das regras | 🟡 | Job opcional (variável `DEPLOY_RULES`). |
| Q8 | Infra como código | 🟡 | Emuladores e regras versionados; sem Terraform. |
| O1 | Erros no front | ⬜ | Como plugar: guia, seção 16. |
| O2–O3 | Desempenho / métricas | ⬜ | |
| O4 | Alertas | 🟡 | Orientação no guia. |
| O5 | Runbook | ✅ | Guia, seção 15. |
| O6 | Suporte/status | ⬜ | |
| P1–P2 | Papéis / acesso do filho | 🔵 | Depende da sua decisão (seção 11). |
| P3 | Notificações | ⬜ | |
| P4 | PWA | ✅ | Instalável, offline do app, ícones próprios (genéricos). |
| P5 | Relatórios | 🟡 | CSV; PDF ⬜. |
| P6–P8 | Metas, modelos, cobrança | ⬜ | |
| P9 | Onboarding | 🟡 | Estados vazios e fluxo guiado de cadastro. |
| P10 | Conflito multi-dispositivo | ⬜ | |

### Resumo
- **Linhas da tabela:** 62 · ✅ feitos: 19 · 🟡 parciais: 21 · ⬜ não feitos: 20 · 🔵 dependem de você: 2.
- **Antes de abrir para outras famílias** (fase 0), faltam principalmente: rodar e validar as regras no emulador, ativar o 2FA nas regras, preencher/revisar os textos legais, backup ativo e a decisão da região do banco.

## 11. Decisões que dependem de você

1. **Vai ser só da sua família ou um produto para outras famílias?** Muda o peso de LGPD, cobrança e suporte.
2. **O filho terá acesso próprio?** Define papéis e o desenho de login.
3. **Os valores são só controle interno ou envolvem pagamento real?** Define o livro-caixa (D6) e o fechamento (D5).
4. **Região do banco de dados** (L6): decidir antes de criar o Firestore de produção.
