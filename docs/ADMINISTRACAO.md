# Ambiente administrativo e acesso por plano — Front

Este documento descreve a implementação do front do Comentou para o ambiente administrativo,
o controle de recursos por plano, a cota mensal e a gestão de usuários. A visão completa (API,
banco, webhooks e fila) está em `API/docs/ADMINISTRACAO.md`.

## 1. Rotas

| Rota | Acesso | Conteúdo |
| --- | --- | --- |
| `/login`, `/cadastro`, `/esqueci-senha`, `/redefinir-senha` | público | autenticação |
| `/validate` | público | confirma o e-mail pelo token do link e já cria a sessão |
| `/privacidade` | público (com resumo opcional logado) | política de privacidade em linguagem simples |
| `/` | autenticado | Painel (resumo, cota, KPIs, onboarding, analytics e atividade recente) |
| `/automacoes` | recurso `automations` | CRUD de automações (`?nova=1` abre o modal) |
| `/contas` | recurso `socialAccounts` | OAuth oficial da Meta (botão principal + modal de seleção via `?oauth=`), conexão manual (avançado), health check, TikTok beta |
| `/links` | recurso `shortLinks` | links curtos, estatísticas, cliques |
| `/atividade` | autenticado | histórico de interações com filtros, paginação e exportação CSV da página |
| `/loja` | recurso `store` | loja de serviços, produtos, pedidos e planos |
| `/planos` | autenticado | plano atual, cota, comparação de recursos, histórico de compras |
| `/exportar` | recurso `exportData` | exportação PDF/CSV/XLSX (gate de plano) |
| `/configuracoes` | autenticado | Perfil, Segurança, Notificações, Privacidade e Conta |
| `/gestao` | `admin` | Administração com abas |
| `*` | público | página 404 do Comentou |

Rotas sem recurso (`/`, `/atividade`, `/planos`, `/configuracoes`) continuam sempre acessíveis.
A API também valida os recursos; o front é a camada de experiência.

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
    `workerRunning`), botão **Processar lote agora** (`POST /queue/run`) e últimos eventos de
    pagamento (`GET /webhooks/payments/events`).
- Aviso no topo: admin tem todos os recursos, **exceto exportação**, que depende de o plano do
  admin ter “Exportação de dados”.

### Planos

Formulário: nome, código (travado ao editar), descrição, preço mensal, **cota mensal de DMs**,
**máximo de contas sociais**, posição, benefícios e switches para cada recurso
(`GET /plan/resources`). A linha mostra:

- `N/7 recursos`, selo “Exporta”/“Sem exportação”;
- cota (`X DMs/mês`) e limite de contas (`N conta(s)`);
- status ativo e botões de energia/excluir/editar.

Regras de UI:

- Excluir com usuários: a API arquiva (`active:false`) e o front avisa.
- `free` não tem botão de excluir.
- **Verificar assinaturas**: executa `POST /plan/expire` e mostra quantas contas voltaram ao Free;
  admins e liberações manuais são preservados.

### Usuários

- “Novo usuário”: nome, e-mail, senha inicial (opcional; vazia = API gera senha forte),
  botão **Gerar senha forte** (Web Crypto), **tipo** (`Usuário comum`/`Administrador`), plano
  (planos cadastrados, ou fallback Free/Criador/Pro/Agência), status e opção **Enviar
  credenciais por e-mail** (marcada por padrão). Contas criadas pelo painel já nascem
  verificadas e ativas. Se o e-mail não for entregue, o painel mostra a senha gerada para o
  admin repassar por canal seguro.
- Editar: nome, e-mail, senha opcional (vazia mantém a atual), tipo, plano, status e opção de
  enviar credenciais por e-mail (com senha vazia + envio marcado, a API gera uma nova senha
  forte e envia).
- Seletor rápido de plano na linha.
- Ícone de chave: abre **“Alterar senha do usuário”** com botão **Gerar senha forte**, senha
  manual ou envio por e-mail; com o campo vazio e o envio marcado, a API gera a senha forte
  automaticamente. Toda troca de senha apaga o token de recuperação pendente.
- Botão ativar/desativar/bloquear; o próprio admin não pode se bloquear nem remover o próprio
  tipo admin.
- Admin não paga plano e tem todos os recursos liberados (backend faz o bypass, exceto
  exportação).
- Conta bloqueada não loga e o token antigo recebe 403; o `SessionBootstrap` desloga ao receber
  401/403.
- O cadastro público (`/cadastro`) cria sempre **usuário comum no Free**, com status `inactive`,
  e só libera o acesso após a confirmação em `/validate`. A tela de cadastro mostra “Confirme seu
  e-mail” com reenvio; a de login mostra o aviso e o botão de reenvio quando a API responde
  `EMAIL_NOT_VERIFIED`. A aba **Gestão** só aparece quando o `type` retornado é `admin`; a
  promoção vem de `ADMIN_EMAILS` ou do painel de um admin.
- Status no registro do usuário: `active`, `inactive` (aguardando confirmação) e `blocked`. A
  lista mostra o status e o selo “E-mail pendente”.
- Todos os campos de senha usam `PasswordInput`, com botão de olho para mostrar/ocultar.

### Fila e webhooks

- Cards: Pendentes, Processando, Falhas definitivas e Worker (Ativo/Parado). Em serverless o
  worker aparece parado — a dica orienta usar o cron `/queue/cron` ou o botão.
- **Atualizar** refaz `GET /queue/stats` (e o react-query também atualiza a cada 15s enquanto a
  aba está aberta).
- **Processar lote agora** chama `POST /queue/run { batches: 1 }` e mostra o total processado,
  falhas e recuperados.
- Painel de eventos de pagamento: provedor, tipo, id do evento, status (Processado/Pendente) e
  data/hora.

## 3. Gate de recursos

Arquivos:

- `src/hooks/usePlanAccess.ts`: `GET /plan/access` com cache de 60s (`staleTime`).
- `src/components/PlanGate.tsx`: `RequirePlanResource` e `PlanUpgradeGate`.
- `src/components/AppShell.tsx`: cadeado (`Lock`) nos itens de menu bloqueados, card de cota
  mensal (usado/total/restante) e selo de plano.
- `src/App.tsx`: rotas envolvidas por `RequirePlanResource` (`automations`, `socialAccounts`,
  `shortLinks`, `store`, `exportData`).

Enquanto o acesso carrega pela primeira vez, a rota não bloqueia (evita piscar). Se a consulta
de `/plan/access` falhar, `RequirePlanResource` **não abre a página**: mostra `LoadError` com
“Tentar novamente” (fail-closed). A API sempre revalida o recurso. O gate mostra o rótulo do
recurso, o plano atual e CTA para `/planos`. Se a assinatura paga venceu, `access.plan` vira
`free` e os extras ficam bloqueados; a plataforma continua acessível.

`canAccessResource(access, resource)` em `src/lib/catalog.ts` é fail-closed:
`access?.resources[resource] === true`. Sem acesso carregado ou sem o recurso, retorna `false`.
O `AppShell` só desenha o cadeado quando `planAccess` já está carregado; `Accounts` não presume
limite de 1 conta enquanto o acesso não chega; `Dashboard` mostra skeleton até `access` resolver
antes de decidir analytics/upsell.

## 4. Exportação

- `src/pages/Export.tsx`: botões PDF, CSV e XLSX, aviso de upgrade e lista do que entra.
- `src/lib/exportBundle.ts`: `exportBundleToCsv`, `exportBundleToPdf` e `exportBundleToXlsx`
  chamam `assertCanExport(canExport)` dentro da geração. Arquivos:
  `comentou-export-<plan>-<yyyy-mm-dd>.(csv|pdf|xlsx)`.
- Free e plano pago vencido: botões desabilitados; a API responde 403.
- Admin só exporta se o plano do admin tiver `exportData` (sem bypass).
- O download JSON em Configurações/Privacidade (`GET /users/me/data`) é um direito LGPD e não
  depende do recurso de exportação.

## 5. Cliente da API

`src/lib/api.ts` expõe:

- `api.plan.access()`, `api.plan.resources()`, `api.plan.expire()`
- `api.catalog.listPlans/createPlan/updatePlan/removePlan`, `api.catalog.products/product`
  e CRUDs de produto
- `api.users.list/create/update/setStatus/setPassword/setPlan`
- `api.users.me/updateMe/updatePassword/updatePreferences/privacy/myData/deleteMe`
- `api.exports.capabilities/all`
- `api.webhooks.events()`
- `api.queue.stats/run`
- `api.socialAccounts.list/create/update/healthCheck/remove`, `api.socialAccounts.oauthStatus()`,
  `oauthStart()`, `oauthSession(id)`, `oauthComplete(id, keys)`, `oauthCancel(id)`
- `api.automations.*`, `api.links.*`, `api.activity.*`, `api.dashboard.*`,
  `api.notifications.*`, `api.orders.*`

## 6. Tipos

`src/types.ts`: `UserType`, `User.type/status/emailVerified/weeklyEmailEnabled`, `PlanResource`
(`automations`, `socialAccounts`, `shortLinks`, `analytics`, `tiktokBeta`, `store`,
`exportData`), `PlanResources`, `PlanResourceLabels`, `Plan.resources/monthlyQuota/maxSocialAccounts`,
`PlanAccess` (`billingPlan`, `isAdmin`, `expired`, cota, contas, `labels`), `AdminUser`,
`ExportCapabilities.resources/formats`, `PrivacySummary` (`user`, `counts`, `stored`,
`notStored`), `QueueStats`, `QueueRunResult`, `WeeklySummary`, `OAuthStatus`,
`OAuthCandidate` (`id`/chave, `alreadyConnected`, `existingAccountId`, `available`),
`OAuthSession` (`candidates`, `expiresAt`, `limit`, `currentCount`, `availableSlots`),
`OAuthCompleteResult` (`connected`, `updated`).

## 7. Verificação

- Free: `/exportar` bloqueado ou com botões desabilitados, `/export/all` 403, recursos padrão
  liberados; analytics bloqueado no painel.
- Admin desliga um recurso: menu com cadeado, rota com `PlanUpgradeGate`, API 403.
- Admin sem `exportData` no plano não exporta; com `exportData`, exporta.
- Admin cria/edita plano, altera cota, limite de contas e recursos, ativa/desativa e
  exclui/arquiva.
- Admin cria usuário (já confirmado e ativo), escolhe o tipo, edita, bloqueia (login e token
  bloqueados), reativa e troca plano.
- Admin redefine a senha pela chave: senha antiga deixa de funcionar, a nova entra; o plano pode
  ser trocado no seletor da linha.
- Usuário `type=admin` não paga e acessa todos os recursos, salvo exportação sem recurso.
- Assinatura vencida: extras bloqueados, Free continua acessível.
- Aba **Fila e webhooks** exibe contadores coerentes com `GET /queue/stats` e processa lote.
- OAuth da Meta: com `enabled: false` em `GET /oauth/status` o botão principal fica desabilitado
  e o aviso indica a conexão manual; com a API configurada, o fluxo `/contas?oauth=<id>`
  seleciona contas até o limite, mostra badges “Já conectada”/“Indisponível”, trata
  `?oauth=empty`/`?oauth=error` com toast e limpa a query; cancelar remove a sessão. No limite
  do plano (`atLimit`) o botão do OAuth continua habilitado para reconectar contas já
  conectadas (apenas a conexão manual fica desabilitada); erros `5xx`/`404`/`410` no complete
  fecham o modal e `400`/`403`/`409`/rede refazem a leitura da sessão para ajustar a seleção.
- `tsc` e build sem erros.
