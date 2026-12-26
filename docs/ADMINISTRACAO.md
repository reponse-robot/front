# Ambiente administrativo e acesso por plano — Front

Este documento descreve a implementação do front do DMGo para o ambiente administrativo,
o controle de recursos por plano, a cota mensal e a gestão de usuários. A visão completa (API,
banco, webhooks e fila) está em `API/docs/ADMINISTRACAO.md`.

## 1. Rotas

| Rota | Acesso | Conteúdo |
| --- | --- | --- |
| `/login`, `/esqueci-senha`, `/redefinir-senha` | público | autenticação; a tela de login tem o link **Assinar** (`/assinar`) para novos usuários (`/cadastro` redireciona para `/login`) |
| `/validate` | público | confirma o e-mail pelo token do link e já cria a sessão |
| `/privacidade` | público (com resumo opcional logado) | política de privacidade em linguagem simples |
| `/assinar` | público | **página de vendas mobile-first** (planos dinâmicos, simulador, FAQ, ilustrações, CTA fixo no mobile) |
| `/` | autenticado | Painel (resumo, cota, KPIs, onboarding, relatórios e atividade recente); sem visitante logado redireciona para `/assinar`; autenticado sem plano redireciona para `/planos` |
| `/automacoes` | recurso `automations` | CRUD de automações (`?nova=1` abre o modal; modelos prontos, prévia e duplicar) |
| `/contas` | recurso `socialAccounts` | OAuth oficial da Meta (botão principal + modal de seleção via `?oauth=`), conexão manual (avançado), health check, TikTok beta |
| `/links` | recurso `shortLinks` | links curtos, estatísticas, cliques |
| `/disparos` | recurso `broadcasts` | disparos em lote para contatos elegíveis (Pro/Agência): campanhas, audiência, confirmação de ritmo/cota, pausar/retomar/cancelar |
| `/atividade` | recurso `automations` | histórico de interações com filtros, paginação e exportação CSV da página (export exige `exportData`) |
| `/loja` | recurso `store` | loja de serviços, produtos, pedidos e planos |
| `/planos` | autenticado | plano atual (ou paywall “Sem plano”), cota de execuções, comparação dos 3 planos e compras |
| `/exportar` | recurso `exportData` | exportação PDF/CSV/XLSX (Pro/Agência) |
| `/configuracoes` | autenticado | Perfil, Segurança, Notificações, Privacidade e Conta |
| `/gestao` | `admin` | Administração com abas |
| `*` | público | página 404 do DMGo |

Rotas com recurso são protegidas no front por `RequirePlanResource` e revalidadas pela API.
`/planos` e `/configuracoes` continuam acessíveis para quem está sem plano (o usuário precisa
ver planos, pagar e gerenciar a própria conta/LGPD). A API também valida os recursos; o front é a
camada de experiência. `/` e `/atividade` não são mais acessíveis sem plano ativo.

## 2. Administração (`/gestao`)

Arquivo: `src/pages/Admin.tsx`.

- Cabeçalho “Administração” + cards: total de usuários, ativos, desativados e planos ativos.
- Navegação por abas (role `tab`):
  - **Serviços**: CRUD do catálogo da loja (curso, orientação, acompanhamento, consultoria).
  - **Pedidos**: confirmação de pagamento/status (`pending`, `paid`, `canceled`, `refunded`).
  - **Usuários**: cadastro, edição, bloqueio/ativação, tipo (`Usuário comum`/`Administrador`) e
    troca de plano.
  - **Planos**: CRUD, ativar/desativar, excluir/arquivar, benefícios, cota mensal, máximo de
    contas sociais e recursos.
  - **Fila e webhooks**: estatísticas da fila FIFO (`pending`, `processing`, `failed`,
    `workerRunning`) e botão **Processar lote agora** (`POST /queue/run`); seção **Cakto** com
    URL/configuração do webhook, mapeamento produto/oferta → plano pago e eventos (detalhes
    abaixo).
- Aviso no topo: admin tem todos os recursos, **incluindo exportação**, e não paga plano; contas
  **Gift (cortesia)** são concedidas individualmente na aba Usuários, espelhando Criador, Pro ou
  Agência por um número de dias (ao vencer, bloqueiam o acesso e desligam as automações).

### Planos

Formulário: nome, código (travado ao editar), descrição, preço mensal (> 0), **cota mensal de
execuções** (>= 1), **máximo de contas sociais**, posição, benefícios e switches para cada recurso
(`GET /plan/resources`, incluindo `broadcasts` nos planos Pro/Agência). A API/UI permitem **até 3
planos comerciais ativos**; “Novo plano” fica desabilitado no limite (`PLAN_LIMIT_REACHED`). A linha mostra:

- `N/8 recursos`, selo “Exporta”/“Sem exportação”;
- cota (`X execuções/mês`) e limite de contas (`N conta(s)`);
- status ativo e botões de energia/excluir/editar.

Regras de UI:

- Excluir com usuários: a API arquiva (`active:false`) e o front avisa.
- `free` não existe no catálogo comercial (é só o sentinela interno de “sem plano”).
- **Verificar assinaturas**: executa `POST /plan/expire` e mostra assinaturas vencidas, Gifts
  vencidos, automações desligadas e avisos por e-mail entregues; admins e Gifts ativos são
  preservados.
- Trocar preço/cota/recursos de um plano vale imediatamente para os usuários daquele plano no
  próximo consumo; `plan/access` expõe `monthlyUsagePercent` e `quotaState` (alertas 70/90/100).

### Usuários

- “Novo usuário”: nome, e-mail, **tipo** (`Usuário comum`/`Administrador`) e plano
  (Criador/Pro/Agência cadastrados, inativos + **Sem plano (sem acesso)** + **Gift
  (Criador/Pro/Agência)**, marcado por padrão). **Não há campo de senha na criação**: a conta
  nasce pendente (`status=inactive`, `emailVerified=false`), recebe e-mail de validação com
  link/código (`/validate?token=...`); ao validar o e-mail, a conta é ativada e uma **nova senha
  forte é gerada e enviada por e-mail**. O status inicial fica travado em “P · Pendente
  (aguardando e-mail)”. Na edição de usuário existente continuam disponíveis senha opcional,
  “Gerar senha forte” e “Enviar credenciais por e-mail”.
- **Gift (cortesia)** é um pseudo-plano exclusivo do admin: escolhe-se o **plano espelhado**
  (`giftPlan`: Criador, Pro ou Agência) e os **dias de validade** (`giftDays`, padrão 90; `0`
  = sem expiração; vazio
  na edição mantém a data atual). A API grava o plano pago em `tb_users.plan`, `manualAccess=true`,
  `accessExpiresAt = agora + dias` e `type='user'`: o Gift espelha recursos, cota e contas do
  plano escolhido, sem acesso administrativo, fora da vitrine e de `GET /catalog/plans`. Só pode
  ser concedido/removido por um administrador. Ao vencer, todos os recursos são bloqueados e as
  automações são desligadas; depois que o usuário paga, o plano é reativado, mas as automações
  precisam ser religadas manualmente.
- Editar: nome, e-mail, senha opcional (vazia mantém a atual), tipo, plano (incluindo **Gift
  (cortesia)**, com plano espelhado e dias de validade), status e opção de enviar credenciais
  por e-mail (com senha vazia + envio marcado, a API gera uma nova senha forte e envia). A lista
  mostra selos **Gift** (ativo), **Gift vencido** e **Plano vencido** (assinatura/Gift revogado
  ou encerrado), além da data de validade/vencimento do Gift na linha.
- Admin não precisa de Gift: já tem acesso total, inclusive exportação, e não consome cota.
- Ícone de chave: abre **“Alterar senha do usuário”** com botão **Gerar senha forte**, senha
  manual ou envio por e-mail; com o campo vazio e o envio marcado, a API gera a senha forte
  automaticamente. Toda troca de senha apaga o token de recuperação pendente.
- Botão **Ativar/Desativar** na linha alterna status **A (Ativo)** ↔ **D (Desativado)** via `PATCH
  /users/:id/status` (`active` ↔ `blocked`); o status aparece como selo `A · Ativo` / `D ·
  Desativado` / `P · Pendente (e-mail)` (inactive = aguardando validação de e-mail). O admin não
  pode desativar a própria conta (botão desabilitado e API retorna 400). Também é possível
  alterar o status no modal de edição.
- Seletor de **Tipo** (`Usuário`/`Admin`) na linha via `PATCH /users/:id/type`; o admin não pode
  se rebaixar, mas pode promover/rebaixar qualquer outro usuário. O seletor de **Plano** inclui
  as opções **Gift (Criador/Pro/Agência)**, que enviam o plano pago espelhado + `gift: true` e
  mantêm `type='user'` (Gift nunca tem acesso administrativo). Trocar o plano de um Gift ou
  conceder um novo Gift pela linha usa 90 dias por padrão; para ajustar o plano espelhado ou os
  dias de validade, use o modal de edição do usuário.
- Admin não paga plano e tem todos os recursos liberados (incluindo exportação; backend faz o
  bypass e o worker não consome cota para admin).
- Conta bloqueada não loga e o token antigo recebe 403; o `SessionBootstrap` desloga ao receber
  401/403.
- **Cadastro pelo checkout**: para se cadastrar o usuário acessa `/assinar` (link **Assinar** na
  tela de login), escolhe um plano e vai ao checkout da Cakto; o webhook cria a conta pendente e
  envia o e-mail de validação; ao validar, recebe a senha por e-mail. Também não há cadastro direto
  no front: `/cadastro` redireciona para `/login`, `POST /auth/register` responde
  `403 REGISTRATION_DISABLED` e contas podem ser criadas pelo administrador em `POST /users`. A
  tela de login mostra o aviso e o botão de reenvio quando a API responde `EMAIL_NOT_VERIFIED`
  (contas pendentes). A aba **Gestão** só aparece quando o `type` retornado é `admin`; a promoção
  vem de `ADMIN_EMAILS` ou do painel de um admin.
- Status no registro do usuário: `active` (A · Ativo), `inactive` (P · Pendente aguardando
  validação de e-mail) e `blocked` (D · Desativado pelo admin). A lista mostra o status e o selo
  “E-mail pendente”. O fluxo de validação de e-mail (criação pelo admin ou compra no webhook →
  e-mail com link/código → `/validate?token=...` → `POST /auth/verify-email`) é o que ativa contas
  novas e dispara o **novo e-mail com a senha**; conta desativada (`blocked`) não é reativada por
  esse endpoint. Ativar manualmente uma conta ainda não validada não dispensa a confirmação do
  e-mail. A tela `/validate` informa se a senha foi enviada por e-mail.
- Todos os campos de senha usam `PasswordInput`, com botão de olho para mostrar/ocultar.

### Fila e webhooks (Cakto)

Arquivo `src/pages/Admin.tsx`, aba **Fila e webhooks** (`api.cakto.*`).

**Fila FIFO:**
- Cards: Pendentes, Processando, Falhas definitivas e Worker (Ativo/Parado). Em serverless o
  worker aparece parado — a dica orienta usar o cron `/queue/cron` ou o botão.
- **Atualizar** refaz `GET /queue/stats` (e o react-query também atualiza a cada 15s enquanto a
  aba está aberta).
- **Processar lote agora** chama `POST /queue/run { batches: 1 }` e mostra o total processado,
  falhas e recuperados.

**Webhook Cakto (status):**
- Mostra a URL pública do webhook (`status.webhookUrl` = `PUBLIC_API_URL + caminho`, ou aviso para
  definir `PUBLIC_API_URL`/`CAKTO_WEBHOOK_URL`), o caminho `POST /api/v1/payments/webhooks/cakto`,
  badge configurado/sem `CAKTO_WEBHOOK_SECRET` (com aviso para configurar no `.env` — **segredos
  nunca são exibidos**), fallback body secret, tolerância (s), retenção (dias) e contadores por
  status (`counts`).
- Botões **Atualizar** (status/eventos/mapeamentos) e **Processar pendentes**
  (`POST /payments/cakto/process`, útil em serverless; também há **Reprocessar** por evento).
- Erros de consulta mostram mensagem + **Tentar novamente** (`LoadError` inline).

**Mapeamento de produtos/ofertas → planos (3 planos pagos):**
- Formulário: `ID na Cakto` (`product.id` ou `offer.id`), `Tipo` (`Produto`/`Oferta`), `Rótulo`
  (opcional) e `Plano concedido` — select com os planos pagos ativos retornados por
  `GET /payments/cakto/mappings` (`criador`, `pro`, `agencia`; nunca `Free`). Botão adicionar/salvar
  alterações e cancelar edição.
- Lista: badge do tipo, ID, plano, status ativo/inativo, rótulo, `Switch` ativo/inativo, editar e
  excluir (modal de confirmação). Durante `isLoading` mostra “Carregando mapeamentos…” antes do
  estado vazio “Nenhum mapeamento cadastrado”.
- Texto explica que o plano concedido vem sempre do mapeamento local — nunca do nome/valor pago —
  que a oferta tem prioridade sobre o produto e que, sem mapeamento ativo, o evento fica como
  **Falha (unmapped-product)** para revisão; após mapear, use **Reprocessar**.
- Validação de UI: ID obrigatório e plano pago ativo selecionado; a API também valida e recusa
  `free`/plano inexistente/inativo.

**Eventos Cakto:**
- Filtro por status (`Todos`, `Recebido`, `Processado`, `Falha`, `Ignorado`), busca por pedido,
  e-mail, produto ou evento, paginação (20 por página com Anterior/Próxima e total/retenção).
- Cada linha mostra: status (badge), evento, pedido, status do pedido, e-mail, produto/oferta,
  valor, plano (ou `—`), tentativas, motivo/erro (`lastError`) e data/hora de recebimento.
- Ações: **Ver payload** (abre modal com o payload sanitizado via `GET /events/:id`; aviso de que
  não contém segredo/documento/telefone/endereço/cartão), **Reprocessar** (somente
  `FAILED`/`RECEIVED`; chama `POST /events/:id/retry`, idempotente) e **Excluir** (abre modal de
  confirmação antes de chamar `DELETE /events/:id`). Botão **Atualizar**.
- Erros de carregamento mostram mensagem + **Tentar novamente**; lista vazia diferencia filtros
  ativos.

## 3. Gate de recursos

Arquivos:

- `src/hooks/usePlanAccess.ts`: `GET /plan/access` com cache de 60s (`staleTime`).
- `src/components/PlanGate.tsx`: `RequirePlanResource` e `PlanUpgradeGate`.
- `src/components/AppShell.tsx`: cadeado (`Lock`) nos itens de menu bloqueados, card de cota
  mensal (`monthlyActionsUsed / monthlyQuota`, em execuções), banner de alerta de cota
  (`quotaState` warning/critical/exceeded), selos de plano/Gift/“Plano vencido”/“Gift vencido”
  e **modal global de plano vencido** (`PlanAccess.expired`) com botão **Renovar plano** →
  `/planos` (fora da própria `/planos`, ou nela quando o redirecionamento da raiz traz
  `state.planExpired`).
- `src/App.tsx`: rotas envolvidas por `RequirePlanResource` (`automations` em `/automacoes` e
  `/atividade`, `socialAccounts`, `shortLinks`, `store`, `exportData`); `/` usa `HomePage`, que
  redireciona usuário autenticado sem plano ativo para `/planos`.
- `POST /auth/register` está **desativado** (`403 REGISTRATION_DISABLED`); contas são criadas pelo
  admin ou pelo webhook da Cakto. O usuário precisa assinar (ou receber liberação manual do
  admin) para `hasActivePlan(access)` virar `true`.

Enquanto o acesso carrega pela primeira vez, a rota não bloqueia (evita piscar). Se a consulta
de `/plan/access` falhar, `RequirePlanResource` **não abre a página**: mostra `LoadError` com
“Tentar novamente” (fail-closed). A API sempre revalida o recurso. Sem plano ativo (novo usuário
ou assinatura vencida/revogada), `access.plan` é `free`, `resources` são todos `false`, a cota é 0
e as contas 0; o `PlanUpgradeGate` mostra “Escolha um plano para liberar o painel” (ou, quando
`access.expired`, o aviso de Gift/assinatura vencida com CTA **Renovar plano** para `/planos` e
a orientação de reativar as automações manualmente após pagar). Para plano ativo sem um recurso
específico (ex.: Criador em `exportData`/`analytics`), o gate mostra a tela de upgrade normal.

`canAccessResource(access, resource)` em `src/lib/catalog.ts` é fail-closed:
`access?.resources[resource] === true`. Sem acesso carregado ou sem o recurso, retorna `false`.
O `AppShell` só desenha o cadeado quando `planAccess` já está carregado; `Accounts` não presume
limite de 1 conta enquanto o acesso não chega; `Dashboard` mostra skeleton até `access` resolver
antes de decidir analytics/upsell.

## 4. Exportação

- `src/pages/Export.tsx`: botões PDF, CSV e XLSX, aviso de upgrade e lista do que entra.
- `src/lib/exportBundle.ts`: `exportBundleToCsv`, `exportBundleToPdf` e `exportBundleToXlsx`
  chamam `assertCanExport(canExport)` dentro da geração. Arquivos:
  `dmgo-export-<plan>-<yyyy-mm-dd>.(csv|pdf|xlsx)`.
- Sem plano, Criador e assinatura vencida: botões desabilitados; a API responde 403 (exportação
  é recurso Pro/Agência).
- Admin sempre exporta (`canExport=true`, bypass de `requirePlanResource`), independentemente do plano.
- O download JSON em Configurações/Privacidade (`GET /users/me/data`) é um direito LGPD e não
  depende do recurso de exportação.

## 5. Cliente da API

`src/lib/api.ts` expõe:

- `api.plan.access()`, `api.plan.resources()`, `api.plan.expire()`
- `api.catalog.listPlans/createPlan/updatePlan/removePlan`, `api.catalog.products/product`
  e CRUDs de produto
- `api.users.list/create/update/setStatus/setPassword/setPlan` (`create`/`update`/`setPlan` aceitam `gift`, `giftPlan`, `giftDays`; `api.plan.expire` retorna também `giftsExpired`, `automationsDeactivated` e `notified`)
- `api.users.me/updateMe/updatePassword/updatePreferences/privacy/myData/deleteMe`
- `api.exports.capabilities/all`
- `api.cakto.status()`, `api.cakto.processPending(limit?)`, `api.cakto.events(filters)`,
  `api.cakto.event(id)`, `api.cakto.retryEvent(id)`, `api.cakto.deleteEvent(id)`,
  `api.cakto.deleteEvents(input)`, `api.cakto.mappings()`, `api.cakto.createMapping(input)`,
  `api.cakto.updateMapping(id, input)`, `api.cakto.deleteMapping(id)`
- `api.queue.stats/run`
- `api.socialAccounts.list/create/update/healthCheck/remove`, `api.socialAccounts.oauthStatus()`,
  `oauthStart()`, `oauthSession(id)`, `oauthComplete(id, keys)`, `oauthCancel(id)`
- `api.automations.*`, `api.links.*`, `api.activity.*`, `api.dashboard.*`,
  `api.notifications.*`, `api.orders.*`

## 6. Tipos

`src/types.ts`: `UserType`, `User.type/status/emailVerified/weeklyEmailEnabled`, `PlanResource`
(`automations`, `socialAccounts`, `shortLinks`, `analytics`, `tiktokBeta`, `store`,
`exportData`), `PlanResources`, `PlanResourceLabels`, `Plan.resources/monthlyQuota/maxSocialAccounts`,
`PlanAccess` (`billingPlan`, `isAdmin`, `isGift`, `expired`, `expiresAt`, cota, contas, `labels`), `AdminUser` (`isGift`, `giftExpired`, `accessExpiresAt`, `accessExpiredAt`), `DashboardSummary.plan.expiresAt`,
`ExportCapabilities.resources/formats`, `PrivacySummary` (`user`, `counts`, `stored`,
`notStored`), `QueueStats`, `QueueRunResult`, `WeeklySummary`, `OAuthStatus`, `CaktoEvent`/`CaktoEventStatus`,
`CaktoEventsResponse`, `CaktoMapping`/`CaktoMappingKind`, `CaktoMappingsResponse`,
`CaktoPaidPlanOption`, `CaktoStatus`,
`OAuthCandidate` (`id`/chave, `alreadyConnected`, `existingAccountId`, `available`),
`OAuthSession` (`candidates`, `expiresAt`, `limit`, `currentCount`, `availableSlots`),
`OAuthCompleteResult` (`connected`, `updated`).

## 7. Verificação

- Sem plano (`free`): `/` redireciona para `/planos`; `/exportar` bloqueado, `/export/all` 403;
  qualquer rota com recurso mostra paywall/upgrade; a API responde 403.
- Criador: opera automações/contas/links/loja/atividade; `/exportar`, `/dashboard/analytics` e
  `tiktokBeta` bloqueados.
- Admin desliga um recurso: menu com cadeado, rota com `PlanUpgradeGate`, API 403.
- Admin sem `exportData` no plano não exporta; com `exportData`, exporta.
- Admin cria/edita plano (preço > 0, cota >= 1), altera limite de contas e recursos,
  ativa/desativa e exclui/arquiva; 4º plano ativo é bloqueado pelo limite de 3.
- Admin cria usuário (já confirmado e ativo), escolhe o tipo, edita, bloqueia (login e token
  bloqueados), reativa e troca plano (inclusive para “Sem plano”).
- Admin redefine a senha pela chave: senha antiga deixa de funcionar, a nova entra; o plano pode
  ser trocado no seletor da linha.
- Usuário `type=admin` não paga, não consome cota e acessa todos os recursos, incluindo exportação.
- Assinatura vencida: paywall total (cota 0, contas 0, recursos todos bloqueados); `/planos` e
  `/configuracoes` seguem acessíveis para regularizar.
- Gift ativo (Criador/Pro/Agência): espelha os recursos/cota/contas do plano escolhido, mostra
  selo/data de validade e, ao vencer, exibe modal global de renovação e bloqueia tudo.
- Gift vencido: `GET /plan/access` com `expired=true`, `isGift=true` e `expiresAt`; após pagar,
  o plano reativa, mas as automações continuam desligadas até o usuário religá-las manualmente.
- Aba **Fila e webhooks** exibe contadores coerentes com `GET /queue/stats` e processa lote.
- Cakto: status mostra URL pública e aviso quando `CAKTO_WEBHOOK_SECRET` não está configurado
  (sem expor segredos); mapeamento permite criar/editar/ativar/desativar/excluir com select apenas
  de planos pagos ativos (Criador/Pro/Agência, nunca Free); eventos filtram por status/busca,
  paginam, mostram motivo de falha, abrem payload sanitizado, reprocessam `FAILED`/`RECEIVED` sem
  duplicar concessão e excluem (select de planos pagos nunca inclui `free`).
- OAuth da Meta: com `enabled: false` em `GET /oauth/status` o botão principal fica desabilitado
  e o aviso indica a conexão manual; com a API configurada, o fluxo `/contas?oauth=<id>`
  seleciona contas até o limite, mostra badges “Já conectada”/“Indisponível”, trata
  `?oauth=empty`/`?oauth=error` com toast e limpa a query; cancelar remove a sessão. No limite
  do plano (`atLimit`) o botão do OAuth continua habilitado para reconectar contas já
  conectadas (apenas a conexão manual fica desabilitada); erros `5xx`/`404`/`410` no complete
  fecham o modal e `400`/`403`/`409`/rede refazem a leitura da sessão para ajustar a seleção.
- `tsc` e build sem erros.
