# Guia de configuração e operação — Painel de Rotina dos Filhos

Este guia reúne **tudo o que você precisa fazer manualmente** para o projeto funcionar: Firebase, GitHub, deploy, migração dos dados antigos e operação do dia a dia.
Projeto Firebase usado: `filhos-financas`.

---

## 0. Checklist rápido (ordem recomendada)

| # | Onde | O que fazer | Obrigatório |
|---|------|-------------|:-----------:|
| 1 | Máquina local | Instalar Node 22+, npm e Firebase CLI | Sim |
| 2 | Máquina local | `npm install` e `npm start` para testar | Sim |
| 3 | Firebase Console | Criar/confirmar o banco Firestore | Sim |
| 4 | Firebase Console | Ativar login por **E-mail/senha** | Sim |
| 5 | Firebase Console | Fazer upgrade para **Identity Platform** e ativar **TOTP** (2FA) | Sim |
| 6 | Firebase Console | Autorizar o domínio de produção | Sim |
| 7 | Terminal | Publicar as regras: `firebase deploy --only firestore:rules` | Sim |
| 8 | Firebase Console | Política de senha, proteção contra enumeração, modelo de e-mail | Recomendado |
| 9 | Terminal | Publicar o app: `npm run build` + `firebase deploy --only hosting` | Sim |
| 10 | Navegador | Criar conta, confirmar e-mail, ativar 2FA, criar família (importando o código antigo) | Sim |
| 11 | Terminal | Remover o bloco `families` das regras e publicar de novo | Sim (após migrar) |
| 12 | GitHub | Repositório + secret do deploy automático | Opcional |
| 13 | Firebase/regras | Exigir 2FA também nas regras do Firestore | Recomendado |
| 14 | Código | Preencher `CONTROLLER` em `src/app/core/legal.ts` e **revisar Política/Termos com um profissional** | Sim, antes de abrir para outras famílias |
| 15 | Terminal | Rodar `npm run test:rules` (testa as regras no emulador) **antes** de publicar as regras novas | Sim |
| 16 | Google Cloud | Ativar backup do Firestore (seção 13) | Recomendado |
| 17 | Firebase | Criar projeto de homologação (staging) (seção 14) | Recomendado |

---

## 1. Pré-requisitos locais

1. **Node.js 22 ou superior** e npm (https://nodejs.org).
2. **Firebase CLI**:
   ```bash
   npm install -g firebase-tools
   firebase login
   ```
3. Descompacte o projeto, entre na pasta e instale as dependências:
   ```bash
   cd rotina-filhos
   npm install
   ```

Comandos úteis:

| Comando | Para quê |
|---------|----------|
| `npm start` | Servidor de desenvolvimento em http://localhost:4200 |
| `npm test -- --watch=false` | Roda os testes unitários |
| `npm run build` | Build de produção em `dist/rotina-filhos/browser` |
| `npx ng build --configuration demo` | Build de **demonstração** (sem Firebase, dados de exemplo e login simulado) em `dist/demo/browser`. Não vai para produção; serve só para visualizar o app. |

---

## 2. Firebase Console (https://console.firebase.google.com → projeto `filhos-financas`)

### 2.1 Firestore
> ⚠️ **Escolha a região do banco com cuidado:** ela **não pode ser alterada depois**. Para famílias no Brasil, considere `southamerica-east1` (São Paulo). Confira também a opção de preço/cota da região.

1. Menu **Build → Firestore Database**. Se ainda não existir, **Criar banco de dados** em **modo de produção** (as regras reais são publicadas no passo 2.6).
2. Não é preciso criar coleções nem índices: o app cria tudo sozinho (a consulta de registros usa um único campo, então não pede índice composto).

### 2.2 Login por e-mail e senha
1. **Build → Authentication → Começar**.
2. Aba **Método de login → E-mail/senha → Ativar** (deixe *desativado* o "Link por e-mail/sem senha").
3. Salvar.

### 2.3 Identity Platform e 2FA (TOTP)
O 2FA por app autenticador depende do **Identity Platform** (camada superior do Firebase Authentication).

1. **Authentication → Configurações** (ou o aviso/banner de upgrade) → **Fazer upgrade para o Identity Platform** e aceitar.
   - ⚠️ Confira na tela de upgrade se o plano **Blaze** (pago por uso) é exigido e quais são os preços/cota gratuita atuais. Isso muda com o tempo; não assuma que é grátis.
2. **Authentication → Método de login → Avançado → Autenticação multifator → Ativar**.
3. Habilite o provedor **TOTP** (aplicativo autenticador). SMS **não** é necessário.
4. Salvar.

Se isso não estiver feito, a tela de ativação do 2FA no app mostra: *"A verificação em duas etapas (TOTP) ainda não foi habilitada no Firebase."* — e ninguém consegue passar dessa tela (o 2FA é obrigatório).

### 2.4 Domínios autorizados
**Authentication → Configurações → Domínios autorizados.**
- `localhost` e `filhos-financas.web.app` / `.firebaseapp.com` já vêm por padrão.
- Se usar **domínio próprio** (ex.: `rotina.seudominio.com`), adicione-o aqui, senão o login falha com `auth/unauthorized-domain`.

### 2.5 Endurecimento recomendado (Authentication → Configurações)
- **Política de senha**: ative e defina tamanho mínimo (sugestão: 10) e exigência de letras/números. O app já valida isso no cadastro, mas a política do servidor é a garantia real.
- **Proteção contra enumeração de e-mails** (*Email enumeration protection*): ativar.
- **Modelos de e-mail** (Authentication → Modelos): em **Verificação de endereço de e-mail** e **Redefinição de senha**, troque o idioma para **Português (Brasil)**, ajuste o nome do remetente e o assunto.

### 2.6 Regras do Firestore
O arquivo `firestore.rules` do projeto contém as regras. Publique de uma destas formas:

**Pelo terminal (recomendado):**
```bash
firebase use filhos-financas
firebase deploy --only firestore:rules
```
**Pelo console:** Firestore → aba **Regras** → colar o conteúdo de `firestore.rules` → **Publicar**.

O deploy do Hosting também aplica os **cabeçalhos de segurança e cache** definidos em `firebase.json` (nenhuma ação manual).

O que as regras garantem: só usuário com **e-mail verificado** acessa dados, e só **membros** da família enxergam os dados dela. O convite funciona por e-mail (documento `invites/{e-mail}`).

> Sempre que alterar `firestore.rules`, publique de novo. O deploy automático do GitHub (seção 6) **não** publica regras.

### 2.7 Hosting
1. **Build → Hosting → Começar** (basta ter o site criado; o `firebase.json` já aponta para `dist/rotina-filhos/browser`).
2. Publicar:
   ```bash
   npm run build
   firebase deploy --only hosting
   ```
3. A URL fica em `https://filhos-financas.web.app`.

> O app antigo estava no Netlify. Depois de migrar (seção 4), você pode desativar aquele site.

---

## 3. Primeiro uso (você)

1. Abra o app → **Criar conta** → nome, e-mail, senha (mín. 10 caracteres, letras e números).
2. Abra o e-mail de confirmação (veja o **spam**) e clique no link. A tela do app atualiza sozinha.
3. **Ative o 2FA**: instale um autenticador (Google Authenticator, Microsoft Authenticator, Authy…), escaneie o QR code (ou digite a chave), digite o código de 6 dígitos.
4. **Crie a família** (nome + código antigo, se for importar — seção 4).
5. Para convidar sua esposa: menu **Conta → Convidar** → e-mail dela. Ela cria a conta **com esse mesmo e-mail**, confirma, ativa o 2FA e aparece a opção **"Entrar nessa família"**.

---

## 4. Migração dos dados do app antigo

O app antigo guardava tudo em um único documento `families/{código}` (campo `json`). O novo app importa esse documento.

**Antes de começar**
1. Faça um **backup**: Firestore → coleção `families` → documento com o seu código antigo → copie o valor do campo `json` para um arquivo de texto.
2. Confirme que as regras novas (seção 2.6) estão publicadas — elas contêm um bloco **transitório** que permite ler `families/{código}` a usuários verificados.

**Importar**
1. No primeiro acesso, na tela **Criar minha família**, preencha o **Código antigo** (o mesmo "código da família" que você usava) e clique em **Criar**.
2. Verifique: filhos, rotinas, atividades, bônus e histórico devem aparecer.
3. Se aparecer *"código antigo não foi encontrado"*: a família foi criada vazia; confira o código (diferencia maiúsculas/minúsculas) e se o documento existe no console.

> A importação só ocorre na criação da família. Se a família já existe e você precisar reimportar, apague os documentos da família pelo console e refaça, ou peça ajuda para adicionar um botão de importação na tela Conta.

**Depois de conferir tudo — passo obrigatório**
1. Em `firestore.rules`, **apague** o bloco:
   ```
   // TRANSITÓRIO ...
   match /families/{code} {
     allow get: if verified();
   }
   ```
2. `firebase deploy --only firestore:rules`.
3. (Opcional) apague a coleção `families` no console. Isso desliga de vez o app antigo.

---

## 5. Exigir 2FA também nas regras (recomendado após testar)

Hoje o 2FA é exigido **pelo app**. Quem chamasse a API do Firebase diretamente continuaria entrando só com e-mail e senha. Para fechar essa porta:

1. Teste o fluxo completo com uma conta real (login → código → uso normal).
2. Em `firestore.rules`, na função `verified()`, descomente a condição:
   ```
   && request.auth.token.firebase.sign_in_second_factor == 'totp'
   ```
3. Publique as regras.
4. ⚠️ Quem já estiver logado **sem** ter passado pelo segundo fator (sessão antiga) perde acesso até **sair e entrar de novo** com o código. Logo após **ativar** o 2FA pela primeira vez, a sessão pode não ter a marca do segundo fator: se aparecer `permission-denied`, saia e entre novamente.

---

## 6. GitHub e deploy automático (opcional)

O workflow `.github/workflows/ci.yml` roda testes e build em cada push/PR e, na branch `main`, publica no Hosting.

1. Crie um repositório no GitHub e envie o código (a branch principal deve se chamar `main`):
   ```bash
   git init && git add . && git commit -m "Projeto inicial"
   git branch -M main
   git remote add origin <URL-do-repo>
   git push -u origin main
   ```
2. Crie a **conta de serviço** do deploy:
   - Firebase Console → ⚙️ **Configurações do projeto → Contas de serviço** → *Gerenciar permissões da conta de serviço* (abre o Google Cloud).
   - Crie uma conta de serviço (ex.: `github-deploy`) com o papel **Firebase Hosting Admin**. Se o deploy reclamar de permissão, adicione também **API Keys Viewer**.
   - Em **Chaves → Adicionar chave → JSON**, baixe o arquivo.
3. No GitHub: **Settings → Secrets and variables → Actions → New repository secret**
   - Nome: `FIREBASE_SERVICE_ACCOUNT`
   - Valor: **todo o conteúdo** do JSON baixado.
4. Apague o JSON do seu computador depois de salvar o secret (é uma credencial sensível — nunca o coloque no repositório).

Alternativa mais simples: `firebase init hosting:github` cria a conta de serviço e o secret automaticamente (mas gera um workflow próprio; nesse caso, ajuste ou remova o `deploy` do `ci.yml` para não publicar duas vezes).

---

## 7. Operação do dia a dia

| Situação | O que fazer |
|----------|-------------|
| Convidar alguém | App → **Conta → Convidar**. A pessoa cria a conta com **o mesmo e-mail** e confirma. |
| Cancelar um convite | Firestore → coleção `invites` → apagar o documento com o e-mail. |
| Esqueci a senha | Tela de login → **Esqueci a senha** → link por e-mail. |
| E-mail de confirmação não chega | Ver spam; usar **Reenviar** (espera de 60 s). |
| **Perdi o celular / autenticador** | O console do Firebase não remove o 2FA pela interface. Use o Admin SDK (abaixo). |
| Mudar de celular | Só é possível se ainda tiver acesso ao autenticador antigo (exportando/transferindo no próprio app autenticador). |

**Remover o 2FA de um usuário (Admin SDK)** — precisa de uma chave de conta de serviço do projeto (seção 6, passo 2, com papel suficiente, ex.: *Firebase Authentication Admin*):
```js
// node reset-mfa.js <email>
const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(require('./service-account.json')) });
(async () => {
  const u = await admin.auth().getUserByEmail(process.argv[2]);
  await admin.auth().updateUser(u.uid, { multiFactor: { enrolledFactors: null } });
  console.log('2FA removido; no próximo login a pessoa cadastra um novo autenticador.');
})();
```
Instalação: `npm i firebase-admin`. Não suba esse script nem o JSON para o repositório.

---

## 8. Checklist de testes manuais (faça antes de usar de verdade)

1. Cadastro com senha curta → deve recusar.
2. Cadastro válido → chega e-mail; tela de confirmação atualiza sozinha após clicar no link.
3. Ativação do 2FA com código correto → entra; com código errado → mensagem de erro.
4. Sair e entrar de novo → pede o código do autenticador.
5. Criar família com código antigo → dados aparecem.
6. Marcar tarefas, contar atividades, trocar de dia/mês → valores batem com o app antigo.
7. Abrir o app em dois aparelhos → alterações aparecem nos dois.
8. Modo avião → app abre e permite marcar; ao voltar a internet, sincroniza.
9. Convite: segunda conta (e-mail diferente) entra na família e vê os mesmos dados.
10. Uma terceira conta **sem convite** → vê só "Criar minha família" e **não** acessa os dados da sua família.
11. Depois da seção 4 (remoção do bloco `families`), tentar importar de novo → deve falhar.

---

## 9. Problemas comuns

| Sintoma | Causa provável | Solução |
|---------|----------------|---------|
| `auth/operation-not-allowed` ao ativar 2FA | TOTP/Identity Platform não habilitado | Seção 2.3 |
| `auth/unauthorized-domain` | Domínio não autorizado | Seção 2.4 |
| `permission-denied` no banner de erro | Regras não publicadas, e-mail não verificado, ou (se ativou a seção 5) sessão sem segundo fator | Publicar regras; sair e entrar de novo |
| `auth/too-many-requests` | Muitas tentativas | Aguardar alguns minutos |
| `auth/requires-recent-login` ao ativar 2FA | Sessão antiga | Sair e entrar de novo |
| Convite não aparece para a pessoa | Ela criou a conta com **outro e-mail** | O e-mail do convite e o da conta precisam ser idênticos (sem diferença de maiúsculas) |
| Deploy do GitHub falha por permissão | Conta de serviço sem papel suficiente | Adicionar *Firebase Hosting Admin* e *API Keys Viewer* |
| Aviso de tamanho do bundle no build | Firebase é grande | Já configurado no `angular.json`; ignorar a menos que passe de 1,5 MB |

---

> Veja também o plano de evolução em [LEVANTAMENTO-ESCALABILIDADE.md](LEVANTAMENTO-ESCALABILIDADE.md).

## 10. Limitações conhecidas (não implementado)

- **Sem códigos de recuperação do 2FA** e sem tela para trocar o autenticador (ver seção 7).
- **Sem transferência de propriedade** da família (o dono é fixo).
- **Histórico antigo:** meses fora da janela (90 dias + mês visível) só aparecem ao navegar até eles; a sequência de dias conta no máximo 90.
- **Apagar filho** remove os registros carregados; registros mais antigos do filho ficam órfãos no banco (a exclusão da família, essa sim, apaga tudo).
- **Fechamento de mês** é bloqueado no app e protegido contra alteração nas regras (não dá para editar o fechamento), mas as regras **não impedem** que alguém com acesso direto à API edite os registros diários de um mês já fechado.
- **Papéis** (filho com acesso próprio, cuidador limitado), **notificações**, **App Check**, **observabilidade** e **testes ponta a ponta (e2e)** não foram implementados.
- **Importação do app antigo** só ocorre na criação da família.
- **Custos:** acompanhe Firestore → *Uso* e revise a cota gratuita e os preços vigentes.

## 12. Novidades desta versão (escalabilidade) — o que muda para você

### 12.1 Valores agora em centavos
Todos os valores (atividades, bônus, saldo, pagamentos) são guardados como **números inteiros em centavos** (R$ 2,50 = `250`). Isso elimina erros de arredondamento. Na tela você continua digitando em reais (`2,50`).

> ⚠️ Se você **já usou uma versão anterior em produção** e tem dados lá, os valores antigos estão em reais (ex.: `2.5`) e seriam lidos como 2,5 centavos. Como o app ainda não foi publicado para uso real, a solução mais simples é apagar a família de teste (Conta → Zona de perigo) e **importar do app antigo** (a importação converte reais em centavos sozinha).

### 12.2 Regras do Firestore reforçadas (publicar de novo!)
`firestore.rules` agora valida formato e tamanho dos dados, protege fechamentos/pagamentos (só criar; só o dono apaga), limita a validade dos convites e controla entrada, remoção e saída de membros.

1. Rode os testes das regras (precisa de **Java 21** e internet na primeira vez, para baixar o emulador):
   ```bash
   npm install
   npm run test:rules
   ```
   > Estes testes foram escritos junto com as regras, mas **não puderam ser executados no ambiente onde o código foi gerado** (sem acesso ao emulador). Rode-os você; se algum falhar, **não publique as regras** e me envie a saída. O CI também roda esse passo (job “Regras do Firestore”).
2. Publique: `firebase deploy --only firestore:rules`.
3. Se já tinha famílias criadas antes desta versão, o documento da família não tem o campo `memberInfo` (nome/e-mail dos membros): a lista de membros na tela Conta mostrará “Membro”. Para novas famílias isso é preenchido automaticamente.

### 12.3 Fechamento do mês e pagamentos (como operar)
| O que | Como |
|-------|------|
| Fechar o mês | Filho → **Relatório** → mês desejado → **Fechar mês**. Congela valores e bloqueia edições naquele mês. |
| Reabrir | Só o **dono** da família: Relatório → **Reabrir mês** (recalcula com os valores atuais). |
| Registrar pagamento | Filho → **Financeiro** → valor, data, observação. |
| Corrigir pagamento | Só o **dono** apaga (✕) e registra de novo. |
| Saldo a pagar | Financeiro: soma dos **meses fechados** menos pagamentos. O mês aberto não entra. |

O sistema **não movimenta dinheiro**: é um registro de controle.

### 12.4 Histórico carregado e sequência
Por economia de leituras, o app mantém em tempo real só os **últimos 90 dias** (mais os próximos 45) e o **mês que você está vendo**. Meses antigos carregam quando você navega até eles. A **sequência de dias 100%** conta no máximo 90 dias e aparece como `90+` quando atinge o limite.

### 12.5 Convites, membros e saída
- Convites **expiram em 7 dias** e podem ser cancelados na tela Conta.
- O dono pode **remover** membros; qualquer membro pode **sair** da família.
- Quem perde o acesso (removido ou família excluída) volta sozinho para a tela de criar/entrar em família.
- Ainda **não** há transferência de propriedade (ver limitações).

### 12.6 Privacidade (LGPD) — ações suas
1. **Preencha** `CONTROLLER.name` e `CONTROLLER.contactEmail` em `src/app/core/legal.ts`.
2. **Revise** os textos de Política de Privacidade e Termos com um advogado/consultor de LGPD. Os textos são **modelos-base, não aconselhamento jurídico**. Ao alterar o conteúdo, mude `TERMS_VERSION` (o aceite de cada usuário guarda versão e data).
3. O cadastro da família agora exige o **aceite** (responsável legal + termos). 
4. Em **Conta**: “Baixar meus dados” (JSON de toda a família) e “Zona de perigo” (excluir a família e/ou a conta). A exclusão da conta exige **login recente** (se o app pedir, saia e entre de novo).
5. Defina um canal de atendimento ao titular (o e-mail do passo 1) e um prazo interno para responder pedidos.

### 12.7 PWA (instalar no celular)
O app agora é instalável: no Chrome/Android use **“Instalar app”**; no iPhone, Safari → Compartilhar → **“Adicionar à Tela de Início”**.
- Os ícones (`public/icons/`) são genéricos gerados para este projeto; substitua por arte própria mantendo os tamanhos.
- Atualizações: o app baixa a nova versão em segundo plano e aplica no próximo carregamento. Se algo parecer “preso” numa versão antiga: DevTools → Application → Service Workers → *Unregister* e recarregar.
- O service worker guarda só os arquivos do app (não os dados do Firestore, que têm cache próprio).

### 12.8 Cabeçalhos de segurança e CSP
O Hosting envia `nosniff`, `X-Frame-Options`, `Referrer-Policy` e `Permissions-Policy`. Há também uma **CSP em modo “somente relatório”** (`Content-Security-Policy-Report-Only`): ela **não bloqueia nada**; mostra no console do navegador o que bloquearia.
1. Use o app em produção por alguns dias com o console aberto e procure avisos “Content Security Policy”.
2. Ajuste a política em `firebase.json` se o login ou o Firestore aparecerem nos avisos.
3. Quando estiver limpo, troque o nome do cabeçalho para `Content-Security-Policy` (modo que bloqueia).

### 12.9 Qualidade e CI
- `npm run lint` — ESLint (inclui regras de acessibilidade de template).
- `npm test -- --watch=false` — 27 testes (cálculos, store, telas, login).
- `npm run test:rules` — regras no emulador (seção 12.2).
- O CI roda lint, testes, build de produção e demo, auditoria de dependências (`npm audit`, por ora só informativa) e testes de regras. **O deploy do Hosting só acontece se tudo passar.**
- `.npmrc` contém `legacy-peer-deps=true` porque a biblioteca de teste das regras ainda declara compatibilidade com o `firebase` 12 e o projeto usa o 13. Se a biblioteca atualizar, remova essa linha.
- **Dependabot** abre PRs semanais de atualização (grupos Angular e Firebase).

**Deploy automático das regras (opcional):** crie a *variável* de repositório `DEPLOY_RULES=true` e o *secret* `GCP_SA_KEY` (JSON de uma conta de serviço com o papel **Firebase Rules Admin**). Sem isso, publique as regras manualmente (seção 2.6).

### 12.10 Ambientes (desenvolvimento local com emuladores)
```bash
npm run emulators     # em um terminal (Auth + Firestore + painel em http://localhost:4000)
npm run start:emu     # em outro terminal: app em http://localhost:4200 apontando para os emuladores
```
Nada vai para produção. No emulador **nenhum e-mail é enviado**: para confirmar o e-mail de uma conta de teste, abra o painel (http://localhost:4000 → Authentication) e use o link/código de verificação exibido, ou marque o e-mail como verificado. O 2FA (TOTP) pode não estar disponível no emulador; para testar o fluxo completo use a demonstração ou um projeto de homologação real.

## 13. Backups e recuperação (Firestore)

Hoje **não há backup automático**. Recomendado (precisa de faturamento ativo — confira os preços vigentes):

1. **Recuperação pontual (PITR)** — permite voltar a qualquer minuto dos últimos 7 dias. No Google Cloud Console → Firestore → banco → *Disaster recovery* (ou via `gcloud firestore databases update --database='(default)' --enable-pitr`).
2. **Backups agendados** — ex.: diário com retenção de 7–30 dias: Console → Firestore → *Backups* → *Create schedule* (ou `gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=14d`).
3. **Teste a restauração** uma vez (restaurar para um banco novo) para saber o procedimento antes de precisar.
4. Os comandos `gcloud` podem mudar; confira a documentação vigente do Firestore.

Além disso, cada família pode **baixar os próprios dados** (Conta → Baixar meus dados).

## 14. Homologação (staging)
1. Crie outro projeto no Firebase (ex.: `filhos-financas-staging`) e repita as seções 2.1 a 2.7 nele.
2. Em `src/environments/environment.staging.ts`, troque os valores pela configuração web do novo projeto.
3. `firebase use --add` (alias `staging`) e `npm run build:staging` → `firebase deploy --only hosting --project <id-do-staging>`.
4. Teste ali (inclusive regras) antes de publicar em produção.

## 15. Runbook de incidentes (resumo)
| Situação | Passos |
|----------|--------|
| Usuário perdeu o autenticador | Seção 7 (script Admin SDK para remover o 2FA). |
| Dados apagados/corrompidos | Restaurar backup/PITR (seção 13) para um banco novo, comparar e copiar os documentos afetados. |
| Conta comprometida | Console → Authentication → desativar o usuário; revogar sessões (`revokeRefreshTokens` via Admin SDK); trocar a senha e refazer o 2FA. |
| Pico de `permission-denied` | Regras recém-publicadas? Conferir o job “Regras do Firestore” e o deploy; reverter para a versão anterior das regras no console (Firestore → Regras → histórico). |
| Custos subindo | Firestore → *Uso*; conferir leituras por dia; alertas de orçamento no Google Cloud (Billing → Budgets). |
| Pedido de titular (LGPD) | Exportar/excluir pelo próprio app (tela Conta) ou atender pelo e-mail de contato em até o prazo legal. |

## 16. Observabilidade (não incluída)
Não há monitoramento de erros (Sentry etc.) nesta versão. Para adicionar: crie a conta no serviço, instale o SDK e conecte ao `provideBrowserGlobalErrorListeners()` em `app.config.ts`. Falhas ao salvar já aparecem para o usuário como aviso na tela.

## 11. Estrutura de dados (referência)

```
users/{uid}                       { familyId, email, termsVersion, acceptedAt }
invites/{e-mail em minúsculas}    { familyId, familyName, invitedBy, createdAt, expiresAt }
households/{id}                   { name, ownerUid, members[uid], memberInfo{uid:{n,e}}, schemaVersion, createdAt }
  kids/{kidId}                    { n, c, r[rotina], o, updatedBy, updatedAt }
  settings/config                 { acts[] (valor em centavos), bonus (centavos), updatedBy, updatedAt }
  logs/{kidId_AAAA-MM-DD}         { kidId, date, r{}, a{}, updatedBy, updatedAt }
  closings/{kidId_AAAA-MM}        { kidId, month, summary{}, byAct[], closedAt, closedBy }   (imutável)
  payments/{id}                   { kidId, amount (centavos), date, note, by, createdAt }     (imutável)
families/{código}                 (legado – remover após a migração)
```


## 18. Marca Nossi (o que fazer manualmente)
Veja `docs/MARCA-NOSSI.md`. Resumo do que só você pode fazer:
- [ ] Busca e depósito de marca no INPI (classes 9, 36, 41, 42).
- [ ] Registrar domínio(s) e perfis sociais.
- [ ] Reservar o nome nas lojas (App Store / Google Play) se for publicar app.
- [ ] Firebase Console → Authentication → Templates: trocar o nome do remetente/assunto dos e-mails para "Nossi"; Project settings → "Public-facing name" = Nossi.
- [ ] Preencher `CONTROLLER` em `src/app/core/legal.ts`.


## 19. Painel de administrador (visão de todo o sistema)

### O que existe
Rota `/admin` (mesmo app, mesmo login). Telas: **Visão geral** (KPIs, saúde da base, gráficos, pontos de atenção), **Famílias** (busca, filtros, ordenação, CSV, detalhe com membros/filhos/atividade/financeiro), **Usuários**, **Convites**, **Financeiro agregado**, **Auditoria** e **Segurança**.
Ações do admin: **suspender/reativar** uma família (fica em somente leitura; ainda pode ver, exportar e excluir os dados — LGPD) e **anotar**. Toda ação vai para `adminLog`, imutável.
O admin **não edita** dados das famílias (as regras proíbem).

### Como o acesso é protegido
- O papel é o documento `admins/{uid}`. **Só o Admin SDK cria** (as regras negam pelo app) — ninguém vira admin pelo site.
- `mustChangePassword: true` no início: o app mostra a tela de troca obrigatória e **as regras negam leitura de qualquer dado do sistema** até a troca ser concluída.
- Depois da troca, o admin cadastra o autenticador (2FA), como qualquer usuário.
- Limite conhecido: a marcação `mustChangePassword=false` é gravada pelo navegador do próprio admin depois do `updatePassword`. Um admin mal-intencionado poderia gravá-la sem trocar a senha. Para garantia total, mova esse passo para uma Cloud Function (exige plano Blaze). Para um admin único e confiável, o risco é baixo.

### O que VOCÊ precisa fazer (uma vez)
1. **Conta de serviço**: Console Firebase → Configurações do projeto → Contas de serviço → *Gerar nova chave privada*. Salve como `service-account.json` **fora do Git** (já está no `.gitignore`).
2. **Criar o admin inicial** (na raiz do projeto):
   ```bash
   npm install
   export GOOGLE_APPLICATION_CREDENTIALS=./service-account.json     # PowerShell: $env:GOOGLE_APPLICATION_CREDENTIALS=".\service-account.json"
   node scripts/create-admin.mjs --email seu-email@exemplo.com --project filhos-financas
   ```
   O script imprime a **senha temporária uma única vez**. Guarde-a e apague o `service-account.json` depois (ou guarde num cofre).
3. **Publicar regras e índices** (obrigatório antes do primeiro login do admin):
   ```bash
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project filhos-financas
   ```
   O índice (`firestore.indexes.json`) pode levar alguns minutos para ficar pronto; até lá o painel avisa "falta criar o índice".
4. **Rodar os testes das regras** antes: `npm run test:rules` (precisa de Java; cobre admin, suspensão e auditoria).
5. **Primeiro acesso**: abra o site, entre com o e-mail e a senha temporária → troque a senha (12+ caracteres, maiúsculas, minúsculas, número e símbolo) → cadastre o autenticador → painel.
6. **Esqueceu a senha do admin?** Rode o script de novo com o mesmo e-mail: ele redefine a senha temporária e volta a exigir a troca.
7. **Remover um admin**: apague `admins/{uid}` no console (e, se quiser, desative o usuário no Authentication).

### Limites de escala (veja LEVANTAMENTO-ESCALABILIDADE.md)
O painel lê todas as famílias no navegador do admin (registros dos últimos 90 dias). Funciona bem até algumas centenas de famílias; acima disso, troque por contadores agregados mantidos por Cloud Functions/BigQuery. Último acesso e estado do 2FA dos usuários só existem no Firebase Authentication (não estão no Firestore).

## 20. Subir no GitHub e publicar no Firebase (comandos)
**GitHub** (o projeto já vem com Git: branch `main` + branch `feat/nossi-painel-admin`, ou use `nossi.bundle`):
```bash
# 1) crie um repositório VAZIO no GitHub (ex.: BrunoBafica/nossi), sem README
git remote add origin https://github.com/BrunoBafica/nossi.git
git push -u origin main feat/nossi-painel-admin
gh pr create --base main --head feat/nossi-painel-admin --title "feat: Nossi com painel de administrador" --fill
```
**Firebase** (projeto `filhos-financas`):
```bash
npm ci
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project filhos-financas   # antes do 1º login do admin
npm run build
npx firebase-tools deploy --only hosting --project filhos-financas
```
Console Firebase: Authentication → Método de login → habilite **E-mail/senha**; para o 2FA habilite **Identity Platform** (TOTP). Em Authentication → Configurações → Domínios autorizados confirme `filhos-financas.web.app`. Depois crie o admin (seção 19).
Link do site após o deploy: `https://filhos-financas.web.app`.


## 21. E-mails com a cara do Nossi (confirmação e redefinição de senha)
O app tem uma página própria para os links dos e-mails (`/acao`). Para os e-mails usarem essa página e o texto do Nossi:
1. Console Firebase → Authentication → aba **Modelos** (Templates).
2. Em cada modelo (**Verificação de endereço de e-mail** e **Redefinição de senha**), clique no lápis e:
   - **Nome do remetente:** `Nossi`
   - **Assunto** e **mensagem:** use os textos abaixo.
   - **Personalizar URL de ação:** `https://filhos-financas.web.app/acao`
3. Salve e envie um e-mail de teste criando uma conta.

**Verificação de e-mail**
- Assunto: `Confirme seu e-mail no Nossi`
- Mensagem: `Olá! Falta só um passo para começar no Nossi, o app que organiza a rotina e a mesada dos seus filhos. Toque no link para confirmar seu e-mail: %LINK% Se não foi você, ignore esta mensagem. Equipe Nossi`

**Redefinição de senha**
- Assunto: `Crie uma nova senha no Nossi`
- Mensagem: `Olá! Recebemos um pedido para redefinir a senha da sua conta no Nossi. Toque no link para criar uma nova senha: %LINK% Se não foi você, ignore esta mensagem; sua senha continua a mesma. Equipe Nossi`

Limite: o Firebase só aceita texto simples nesses modelos, sem logo nem botões coloridos. Um e-mail com layout próprio (logo, botão, cores) exige enviar por uma Cloud Function e um serviço de e-mail (Resend, SendGrid); isso pede o plano Blaze e entra no item de notificações (WhatsApp/Telegram) do levantamento.
Também configure o domínio de envio próprio (SPF/DKIM) se quiser que os e-mails saiam de `contato@seudominio` em vez de `noreply@filhos-financas.firebaseapp.com` (Modelos → Personalizar domínio).
