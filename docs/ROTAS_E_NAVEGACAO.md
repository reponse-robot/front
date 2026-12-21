# Rotas, navegação e guards — Front

Roteamento com **React Router 7** (`src/App.tsx`). Páginas internas são carregadas com
`React.lazy` + `Suspense` (code-splitting por rota). Páginas de autenticação são importadas
diretamente.

## 1. Mapa de rotas

| Caminho | Componente | Guard | Observação |
| --- | --- | --- | --- |
| `/login` | `Login` | público | e-mail/senha, link “Esqueci a senha” (recuperação por e-mail) e reenvio de verificação quando `EMAIL_NOT_VERIFIED` |
| `/cadastro` | `Register` | público | cria conta Free e mostra tela “Confirme seu e-mail” |
| `/esqueci-senha` | `ForgotPassword` | público | envia link de redefinição (1h, uso único); em dev mostra o link; resposta é genérica |
| `/redefinir-senha` | `ResetPassword` | público | lê `?token=` e define nova senha; o backend consome o token atomicamente e o apaga |
| `/validate` | `ValidateEmail` | público | confirma e-mail via `?token=`, cria sessão e vai ao painel |
| `/privacidade` | `Privacy` | público | página LGPD; se logado, permite baixar dados e ver resumo |
| `/` | `Dashboard` | `RequireAuth` | resumo, cota, KPIs, onboarding, analytics (recurso `analytics`) e atividade recente |
| `/automacoes` | `Automations` | `RequirePlanResource('automations')` | CRUD de automações; `?nova=1` abre o modal de criação |
| `/contas` | `Accounts` | `RequirePlanResource('socialAccounts')` | contas conectadas, OAuth oficial da Meta (`?oauth=<sessionId>`, `?oauth=error`, `?oauth=empty`), health check, TikTok beta |
| `/links` | `Links` | `RequirePlanResource('shortLinks')` | links curtos, estatísticas e cliques |
| `/atividade` | `Activity` | `RequireAuth` | histórico com filtros/paginação; exportação CSV da página exige `exportData` |
| `/loja` | `Store` | `RequirePlanResource('store')` | serviços da loja, pedidos e planos |
| `/planos` | `Plans` | `RequireAuth` | plano atual, cota, comparação de recursos, compras |
| `/exportar` | `Export` | `RequirePlanResource('exportData')` | exportação PDF/CSV/XLSX |
| `/configuracoes` | `Settings` | `RequireAuth` | abas Perfil, Segurança, Notificações, Privacidade, Conta (`?tab=`) |
| `/gestao` | `Admin` | `RequireAuth` + `RequireAdmin` | abas Serviços, Pedidos, Usuários, Planos, Fila e webhooks (fila FIFO + Cakto) |
| `*` | `NotFound` | público | página 404 do Comentou |

`RequireAuth` redireciona para `/login` quando não há token. `RequireAdmin` redireciona para `/`
quando `user.type !== 'admin'`.

## 2. Ordem dos guards

```
<Route element={<RequireAuth />}>        // exige token
  <Route element={<AppShell />}>         // layout com sidebar/topbar
    <Route index element={<Dashboard />} />
    <Route path="automacoes" element={
      <RequirePlanResource resource="automations"><Automations /></RequirePlanResource>
    } />
    ...
    <Route element={<RequireAdmin />}>
      <Route path="gestao" element={<Admin />} />
    </Route>
  </Route>
</Route>
```

- `RequirePlanResource` busca `usePlanAccess()`; somente durante o primeiro carregamento
  (`isLoading`) renderiza os filhos para não piscar. Sem `data` (erro na consulta), mostra
  `LoadError` com retry (fail-closed). Se `canAccessResource(data, resource)` for `false`, mostra
  `PlanUpgradeGate` com CTA para `/planos`. A API revalida em toda chamada.
- `SessionBootstrap` roda ao montar o app: quando há token, chama `api.users.me()` e atualiza os
  dados do usuário; em `401`/`403` limpa o cache e faz logout (conta bloqueada/expirada/sem
  verificação). Também escuta o evento `comentou:unauthorized`: qualquer chamada da API que
  responda `401` com token (exceto `/auth/login`) limpa o cache do React Query, faz logout e
  redireciona para `/login`.
- Login e confirmação de e-mail chamam `queryClient.clear()` antes de `setSession`; logout e
  exclusão de conta também limpam o cache — o próximo usuário no mesmo navegador nunca vê dados
  da sessão anterior.
- As páginas de dados (Dashboard, Automações, Contas, Links/cliques, Atividade, Loja, Planos,
  Exportar) tratam `isError` com `LoadError` + “Tentar novamente” em vez de exibir estado vazio
  enganoso. A aba **Fila e webhooks** do Admin também mostra erro + retry nas consultas Cakto
  (status, eventos e mapeamentos), com filtro de status, busca, paginação, mapeamento
  produto/oferta → plano pago e ações Reprocessar/Ver payload/Excluir.

## 3. Navegação (`src/components/AppShell.tsx`)

Sidebar com grupos (desktop fixa; mobile em drawer):

| Grupo | Itens | Ícone de bloqueio |
| --- | --- | --- |
| **Automação** | Painel (`/`), Automações (`/automacoes`), Contas conectadas (`/contas`), Links curtos (`/links`), Atividade (`/atividade`) | `Lock` quando o recurso está `false` em `usePlanAccess` |
| **Comentou** | Meu plano (`/planos`), Loja de serviços (`/loja`), Exportar dados (`/exportar`) | mesmos recursos `store`/`exportData` |
| **Administração** | Gestão (`/gestao`) — só para `user.type === 'admin'` | — |

Outros elementos do shell:

- **Card de cota**: plano atual (`planLabel(access.plan ?? user.plan)`), barra de progresso
  `monthlyActionsUsed / monthlyQuota` e restante; botão para `/planos`.
- **Botão “Nova automação”**: leva a `/automacoes?nova=1`.
- **Tema**: `useTheme()` alterna claro/escuro (chave `comentou.theme`).
- **Menu do usuário**: nome, e-mail, link para Configurações, Privacidade e Sair.
- **Rodapé**: slogan “Comentou, chegou na DM.” e selo de privacidade compacto.
- **Topbar**: título da página atual (derivado da rota) e ações rápidas.

## 4. Páginas e responsabilidades

### Dashboard (`/`)

- `GET /dashboard/summary` (sempre) e `GET /dashboard/analytics?days=30` (somente se o recurso
  `analytics` estiver liberado; caso contrário mostra card de upgrade).
- KPIs: interações hoje/semana/mês, cliques, contas ativas, automações ativas, links.
- Card de cota mensal com `Progress` e aviso quando perto do limite.
- Onboarding quando não há contas/automações (CTAs para `/contas` e `/automacoes`).
- Gráficos com **Recharts** (interações e cliques por dia, ranking por automação/plataforma) e
  lista de atividade recente.

### Automations (`/automacoes`)

- Lista com status, conta, gatilho, canal, keywords, cooldown, link curto e post da regra.
- Modal de criação/edição: nome, conta, **Post específico (opcional)**, gatilho (`COMMENT_ANY`
  ou `COMMENT_KEYWORD` + keywords), canal (`PUBLIC_REPLY`, `DIRECT_MESSAGE`, `BOTH`), templates
  de resposta pública e DM (um por linha, spintax), link curto, cooldown e ativo.
- **Post específico:** aceita link completo do post do Instagram/Facebook ou ID. Estado separado
  `postInput` (link/ID exibido) e `postExternalId` (ID resolvido enviado ao salvar). Ao colar um
  link, o botão **Usar este link** (ou `onBlur`) chama
  `POST /social-accounts/:accountId/resolve-post` com a conta selecionada; mostra spinner,
  preenche o ID e exibe preview (permalink/caption/tipo/data). Falha mostra mensagem inline
  (“Não consegui identificar o post por esse link...”) e não salva link cru como ID.
- **Selecionar dos últimos posts:** carrega `GET /social-accounts/:accountId/posts?limit=25`
  quando há conta selecionada e exibe caption resumida + data + tipo; ao escolher, define
  `postExternalId` e `postInput = permalink || id`. Trata loading, erro (aviso + “Tentar
  novamente”, mantendo o campo manual) e lista vazia (permite colar ID/link).
- No submit, se houver `postInput` ainda não resolvido, resolve antes de salvar (ID puro é
  aceito direto) e bloqueia com erro se não conseguir; `postInput` vazio envia
  `postExternalId: null` (todos os posts). Ao editar uma regra existente, `postInput` inicia com
  o ID atual e a dica lembra que dá para substituir por link ou post recente.
- Toggle rápido (`PATCH /automations/:id/toggle`) e exclusão com confirmação.
- `?nova=1` abre o modal automaticamente (link da sidebar).

### Accounts (`/contas`)

- **Conexão automática (principal)**: botão **“Conectar com Instagram/Facebook”** chama
  `POST /social-accounts/oauth/start` (com `credentials: 'include'`, para o navegador guardar o
  cookie HttpOnly de nonce) e redireciona `window.location.href = url` para o diálogo oficial da
  Meta. Fica desabilitado apenas durante o carregamento/redirecionamento ou quando
  `GET /social-accounts/oauth/status` não confirma `enabled: true` (fail-closed); **não** é
  desabilitado por `atLimit` — no limite o usuário ainda pode reconectar contas já conectadas
  pelo OAuth (o modal limita novas seleções por `availableSlots`). Erro ao iniciar vira toast.
- **Conexão manual no limite**: o botão/ação **“Conexão manual (avançado)”** continua
  desabilitado quando `atLimit` (é usado para novas contas/token manual).
- **OAuth indisponível**: se `oauth/status` retornar `enabled: false` (ex.: API sem
  `META_APP_ID`/`META_APP_SECRET` ou sem redirect HTTPS válido), o botão principal fica
  desabilitado e a página mostra um aviso discreto orientando usar a **“Conexão manual
  (avançado)”**, que continua funcionando.
- **Retorno do callback** (`/contas?oauth=...`):
  - `?oauth=<sessionId>`: busca `GET /social-accounts/oauth/session/:id` e abre o modal de
    seleção **“Conectar contas com a Meta”** (lista com ícone Instagram/Facebook, nome,
    `@username`, página vinculada e badges “Já conectada”/“Indisponível”). Caixas de seleção
    vêm marcadas por padrão para todas as contas disponíveis até as vagas do plano
    (`availableSlots`; contas já conectadas podem ser marcadas para reconexão sem consumir
    vaga). O topo mostra `Plano atual: X de Y conta(s) · pode conectar mais N` ou
    `Admin sem limite` e a contagem de selecionadas; contas novas além do limite ficam
    desabilitadas e contas de outro usuário aparecem como “Indisponível”. O botão
    **“Conectar selecionadas (N)”** chama `POST .../oauth/session/:id/complete { keys }`, mostra
    toasts de conectadas/reconectadas (a API retorna `{ connected, updated }`, sem `skipped`),
    limpa a query e invalida `['social-accounts']`, `['dashboard']` e `['plan']`. **Cancelar**
    (ou fechar o modal) chama `DELETE .../oauth/session/:id` e limpa a query.
  - **Erros no complete**: `5xx`, `404` e `410` fecham o fluxo (`finishOAuth`) e mostram toast
    amigável (5xx usa a mensagem genérica de erro momentâneo; a sessão provavelmente já foi
    consumida). `400`, `403 ACCOUNT_LIMIT_REACHED`, `409 ACCOUNT_ALREADY_CONNECTED`/
    `ACCOUNT_OPERATION_IN_PROGRESS` e falha de rede (`status 0`) mantêm o modal aberto e
    **refazem `oauthSession(sessionId)`** para atualizar `available`/`availableSlots`; a
    seleção atual é podada (contas que ficaram indisponíveis saem e contas novas além das vagas
    são limitadas), permitindo ajustar e tentar de novo. `429` mantém o modal aberto para nova
    tentativa. Se a releitura da sessão retornar `404`/`410`, o efeito de erro da sessão avisa e
    limpa a query.
  - `?oauth=empty`: toast avisando que nenhuma conta do Instagram Professional/Página foi
    encontrada e limpeza da URL.
  - `?oauth=error&reason=...`: toast amigável conforme o motivo (`access_denied`,
    `invalid_state`, `missing_code`, `config`, `meta_error`, `server_error`) e limpeza da URL.
  A query é removida com `replace` (sem criar histórico) e os avisos são disparados uma única
  vez (guard por ref, seguro no StrictMode).
- **Conexão manual (avançado)**: botão secundário discreto (ícone `KeyRound`) que abre o modal
  manual existente de criação/edição; também disponível no estado vazio e no aviso de OAuth
  indisponível. O modal de criação tem título “Conexão manual (avançado)” e texto orientando
  preferir a conexão automática.
- Cards por conta: plataforma (Instagram/Facebook/TikTok), @usuário, status de saúde, último
  webhook, ativação e ações (health check, **Reinscrever webhook** para contas Instagram via
  `POST /social-accounts/:accountId/subscribe-webhook` com toast de sucesso/erro, editar,
  remover).
- Modal manual: plataforma, `externalId`, usuário, token (nota AES-256-GCM), refresh token,
  expiração, `metadata` (`instagramBusinessId`) e ativo.
- TikTok em beta: aviso de roadmap e bloqueio conforme recurso `tiktokBeta`.
- Limite de contas exibido a partir de `access.maxSocialAccounts`; quando atingido, o aviso
  lembra que contas já conectadas ainda podem ser reconectadas pelo OAuth.

### Links (`/links`)

- Cards/linha com `shortUrl`, destino, título, total de cliques e cliques nos últimos 7 dias.
- Ações: copiar URL, editar, excluir e ver cliques.
- Modal de cliques (`GET /links/:id/clicks`): total, visitantes únicos e últimos 100 cliques.
- Criação com destino http/https, título e slug opcional.

### Activity (`/atividade`)

- Filtros: status, automação, conta, plataforma; paginação (`limit`/`offset`).
- Linha expansível com detalhes (`commentText`, `replySent`, `dmSent`, `error`, `rawContext`).
- Exportação CSV da página atual (botão) exige `exportData` (`canExport`).

### Store (`/loja`)

- Produtos agrupados por tipo (`course`, `orientation`, `mentorship`, `consulting`) com filtro;
  modal de compra que cria pedido (`POST /orders`).
- Meus pedidos com status, cancelamento e orientação de comprovante por e-mail.
- Cards de planos com CTA para contratação por e-mail (`contato@comentou.app.br`).

### Plans (`/planos`)

- Plano atual + barra de cota (`usePlanAccess`), recursos inclusos.
- Cards dos demais planos retornados por `GET /catalog/plans`.
- Tabela comparativa de recursos (`PLAN_RESOURCE_LABELS`).
- Histórico de compras/pedidos e assinatura; cancelamento de pedido; CTA de contato.

### Settings (`/configuracoes`)

Abas (também acessíveis por `?tab=`):

1. **Perfil**: nome, e-mail (somente leitura), resumo da conta.
2. **Segurança**: alterar senha (senha atual + nova senha com mínimo 8 + confirmação), com
   botões de olho (`PasswordInput`).
3. **Notificações**: opt-in de resumo semanal (`weeklyEmailEnabled`), prévia
   (`GET /notifications/weekly-summary`) e envio de teste (`POST /notifications/weekly-summary`).
4. **Privacidade**: `PrivacySeal` completo, resumo LGPD (`GET /users/me/privacy`) com contagens
   e listas `stored`/`notStored`, download JSON (`GET /users/me/data`).
5. **Conta**: exclusão com modal que exige digitar `EXCLUIR` para habilitar “Confirmar exclusão”,
   avisando sobre exportação prévia e logout.

### Admin (`/gestao`)

Ver `ADMINISTRACAO.md`.
