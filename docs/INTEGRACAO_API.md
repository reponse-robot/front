# Integração com a API — Front

Cliente HTTP central em `src/lib/api.ts`, tipado por `src/types.ts`. Todas as chamadas passam
por um único `request<T>()` que:

1. monta a URL `${VITE_API_URL ?? ''}/api/v1${path}` (em dev o Vite faz proxy de `/api` para
   `http://localhost:2222` via `vite.config.ts`; em dev com túnel/gateway same-site, use
   `VITE_API_URL` vazio e abra o front pela URL do túnel/gateway — ver §7);
2. injeta `Content-Type: application/json` e `Authorization: Bearer <token>` quando há sessão;
3. faz `fetch` com **`credentials: 'include'`** (necessário para o cookie `HttpOnly` de nonce do
   OAuth da Meta em `POST /social-accounts/oauth/start` cross-origin quando há `VITE_API_URL`;
   a API responde CORS com `credentials: true` e o callback de origem já existente — front e
   API devem ser same-site, ex.: `app.dmgo.com.br` + `api.dmgo.com.br` ou
   `localhost:5173`/`localhost:2222` em dev), interpreta o envelope
   `{ success, data }` / `{ success, message, code, … }`;
4. lança `ApiError` com `status`, `code`, `details` e mensagem amigável.

## 1. Variáveis de ambiente do front

| Variável | Onde | Descrição |
| --- | --- | --- |
| `VITE_API_URL` | `.env` (dev) / `.env.production` (prod) | URL pública da API. Em dev fica vazio (proxy `/api` → `http://localhost:2222`); no build de produção `FRONT/.env.production` define `https://api.dmgo.com.br`. Vazio em produção = mesma origem (rewrite) |
| `VITE_CHECKOUT_CRIADOR` | `.env` / `.env.production` | Link de checkout Cakto do plano Criador. Padrão embutido: `https://pay.cakto.com.br/vfad4pv_1515405` |
| `VITE_CHECKOUT_PRO` | `.env` / `.env.production` | Link de checkout Cakto do plano Pro. Padrão embutido: `https://pay.cakto.com.br/yovsxai_1515432` |
| `VITE_CHECKOUT_AGENCIA` | `.env` / `.env.production` | Link de checkout Cakto do plano Agência. Padrão embutido: `https://pay.cakto.com.br/xf3pcdd_1515453` |

Os links de checkout têm padrão embutido em `src/lib/checkout.ts` (funcionam em dev local e em
produção mesmo sem `.env`); as variáveis acima só sobrescrevem esses valores. O `.env.production`
versionado já aponta para `https://api.dmgo.com.br` e os 3 checkouts oficiais.

## 2. Sessão e armazenamento

- `src/stores/auth.ts` (Zustand + `persist`): chave **`dmgo.auth`** com `{ user, token }`.
  Migra automaticamente sessões antigas de `kalisto.auth` e `orbesaldo.auth`.
- `readToken()` em `api.ts` lê `dmgo.auth.state.token` (com fallback para as chaves legadas).
- `src/stores/theme.ts`: chave **`dmgo.theme`** (`light`/`dark`), com migração de
  `kalisto.theme` e preferência inicial do sistema (só grava quando o usuário alterna o tema).
- `queryClient.clear()` é chamado em login, confirmação de e-mail, logout e exclusão de conta
  para nunca reaproveitar dados de uma sessão anterior no mesmo navegador.
- Nenhum token de rede social é guardado no navegador.

## 3. Erros e mensagens

`friendlyMessage(path, status, message)`:

- `401` em `/auth/login` → “E-mail ou senha incorretos.”;
- `5xx` → “Tivemos um problema momentâneo…”;
- `401` em outras rotas → “Sua sessão expirou. Entre novamente.”;
- usa a `message` da API quando existe e não parece técnica (regex bloqueia `fetch`, `network`,
  `mongo`, `mongoose`, `undefined`, `null`, `stack`, `timeout` etc.);
- fallbacks por status para 0/400/403/404/409/429.

`ApiError` preserva `status`, `code` (ex.: `EMAIL_NOT_VERIFIED`, `PLAN_RESOURCE_REQUIRED`,
`RATE_LIMITED`) e `details` (payload completo) para decisões específicas — por exemplo, o login
usa `code` e `email` para exibir o botão de reenvio.

Em qualquer `401` com token (exceto `/auth/login`), `request()` dispara o evento
`dmgo:unauthorized` na `window`; o `SessionBootstrap` limpa o cache do React Query, faz
logout e navega para `/login` — sessão expirada/bloqueada não deixa telas quebradas.

## 4. Grupos do cliente

| Grupo | Métodos principais |
| --- | --- |
| `api.auth` | `register`, `login`, `verifyEmail`, `resendVerification`, `forgotPassword`, `resetPassword` |
| `api.users` | `me`, `updateMe`, `updatePassword`, `updatePreferences`, `privacy`, `myData`, `deleteMe`, `list`, `create`, `update`, `setStatus`, `setPassword`, `setPlan` |
| `api.socialAccounts` | `list`, `create`, `update`, `healthCheck`, `remove`, `oauthStatus`, `oauthStart`, `oauthSession(id)`, `oauthComplete(id, keys)`, `oauthCancel(id)` |
| `api.automations` | `list`, `create`, `update`, `toggle`, `remove` |
| `api.links` | `list`, `create`, `update`, `remove`, `clicks` |
| `api.activity` | `list(filters)` |
| `api.dashboard` | `summary`, `analytics(days)` |
| `api.queue` | `stats`, `run(batches)` |
| `api.notifications` | `weeklySummary`, `sendWeeklySummary` |
| `api.catalog` | `listPlans(all?)`, `createPlan`, `updatePlan`, `removePlan`, `products`, `product(slug)`, `createProduct`, `updateProduct`, `removeProduct` |
| `api.orders` | `mine`, `create`, `cancel`, `all`, `setStatus` |
| `api.plan` | `access`, `resources`, `expire` |
| `api.exports` | `capabilities`, `all` |
| `api.cakto` | `status`, `processPending(limit?)`, `events(filters)`, `event(id)`, `retryEvent(id)`, `deleteEvent(id)`, `deleteEvents(input)`, `mappings`, `createMapping(input)`, `updateMapping(id, input)`, `deleteMapping(id)` |

As respostas seguem os tipos de `src/types.ts` (`PlanAccess`, `PrivacySummary`, `QueueStats`,
`WeeklySummary`, `ExportCapabilities`, `SocialAccount`, `AutomationRule`, `ShortLink`,
`InteractionLog`, `Product`, `Order`, `AdminUser`, `OAuthStatus`, `OAuthCandidate`,
`OAuthSession`, `OAuthCompleteResult`, `CaktoEvent`, `CaktoEventsResponse`, `CaktoMapping`,
`CaktoMappingsResponse`, `CaktoPaidPlanOption`, `CaktoStatus` etc.).

### OAuth da Meta no cliente

- `oauthStatus()` → `GET /social-accounts/oauth/status` (`{ enabled, hasConfigId, missing? }`);
  a página `/contas` só habilita o botão principal quando `enabled === true`.
- `oauthStart()` → `POST /social-accounts/oauth/start` (`{ url }`); a API também envia
  `Set-Cookie: dmgo_oauth_nonce=...; HttpOnly; SameSite=Lax; Path=/api/v1/social-accounts/oauth; Max-Age=<TTL>`
  (`Secure` em produção), armazenado pelo navegador porque o `request()` usa
  `credentials: 'include'`. O front redireciona `window.location.href = url` para o diálogo da
  Meta (não abre popup). O callback público exige esse cookie junto com o `state` e sempre o
  apaga.
- `oauthSession(id)` → `GET /social-accounts/oauth/session/:id`; candidatos sem tokens, com
  `alreadyConnected`, `existingAccountId`, `available` e informações de limite (`limit`,
  `currentCount`, `availableSlots`).
- `oauthComplete(id, keys)` → `POST .../oauth/session/:id/complete` com `{ keys }` (chaves
  `candidate.id`, ex. `INSTAGRAM:1784…`); retorna `{ connected, updated }` de contas públicas
  (sem `skipped`; conflito/duplicidade falha a seleção inteira com `409` e rollback na API).
- `oauthCancel(id)` → `DELETE .../oauth/session/:id`; chamado ao fechar/cancelar o modal.
- Retornos do callback tratados pela página: `/contas?oauth=<sessionId>`,
  `/contas?oauth=empty` e `/contas?oauth=error&reason=<motivo>`; a query é sempre limpa com
  `setSearchParams(..., { replace: true })`.
- Erros do `complete` na página `/contas`: `5xx`/`404`/`410` fecham o fluxo com toast
  genérico; `400`/`403`/`409`/status `0` (rede) refazem `oauthSession(sessionId)` para atualizar
  `available`/`availableSlots` e podar a seleção; `429` mantém o modal aberto para nova
  tentativa. `ApiError` preserva `status` e `code` (`ACCOUNT_LIMIT_REACHED`,
  `ACCOUNT_ALREADY_CONNECTED`, `ACCOUNT_OPERATION_IN_PROGRESS`, `OAUTH_SESSION_*`) para essa
  decisão.

## 5. Dados no servidor (React Query)

`QueryClient` em `App.tsx`:

- `staleTime: 30_000`, `retry: 1`, `refetchOnWindowFocus: false`.

Convenções de chaves usadas pelas páginas:

| Chave | Origem |
| --- | --- |
| `['plan', 'access']` | `usePlanAccess()` — cache de 60s |
| `['dashboard', 'summary']`, `['dashboard', 'analytics', days]` | Dashboard |
| `['automations']`, `['social-accounts']`, `['links']`, `['links', id, 'clicks']` | páginas de automação |
| `['activity', filters]` | Atividade |
| `['catalog', 'plans']`, `['catalog', 'products']`, `['orders', 'mine']` | Planos/Loja |
| `['users', 'privacy']`, `['notifications', 'weekly-summary']` | Configurações/Privacidade |
| `['queue', 'stats']`, `['cakto', 'status']`, `['cakto', 'events', filtros]`, `['cakto', 'mappings']` | Admin → Fila e webhooks (fila + Cakto) |
| `['export', 'capabilities']` | Exportar |
| `['oauth-status']`, `['oauth-session', sessionId]` | Accounts (OAuth da Meta; `oauth-status` com cache de 5 min, sessão sem cache) |

Mutations invalidam as chaves relacionadas via `queryClient.invalidateQueries` após sucesso.
Erros de mutation viram `toast.error(error.message)` (sonner) ou mensagem inline no formulário.

## 6. Fluxo de autenticação no front

1. `Login`/`ValidateEmail` chamam a API e, em sucesso, `setSession({ user, token })`. Não há tela
   de cadastro público (`Register` foi removido; `/cadastro` redireciona para `/login`).
2. `SessionBootstrap` relê `GET /users/me` a cada mudança de token; `401`/`403` → `logout()`.
3. Rotas internas exigem token (`RequireAuth`). `403` de conta bloqueada derruba a sessão.
4. `usePlanAccess` busca `GET /plan/access`; os guards de recurso e a sidebar usam esse resultado.
5. `logout()` limpa `user` e `token` do store persistido e redireciona para `/login`.

## 7. Proxy de desenvolvimento e túnel (API only)

`vite.config.ts`:

```ts
server: { port: 5173, proxy: { '/api': { target: 'http://localhost:2222', changeOrigin: true } } }
```

Assim, em dev, `VITE_API_URL` fica **vazio** no `.env.example` e o front chama `/api/v1/...` na
mesma origem (o proxy do Vite encaminha `/api` para a API em `PORT`, padrão `2222`). O redirect
de links curtos (`/r/:slug`) é servido pela API no domínio `SHORT_DOMAIN`.

**Túnel cloudflared (somente API) + gateway same-site (opcional):**

1. `npm run dev` na API (`2222`) e no FRONT (Vite `5173`).
2. `npm run dev:gateway` na API — gateway local em `http://localhost:<GATEWAY_PORT>` (exemplo
   configurável `3000`; `API_TARGET`/`FRONT_TARGET` opcionais). Encaminha `/api*` para a API e os
   demais paths para o Vite, preservando headers/cookies/corpo cru/redirects/WebSocket.
3. `npx cloudflared tunnel --url http://localhost:<GATEWAY_PORT>` gera a URL HTTPS
   `https://xxxx.trycloudflare.com`; defina `PUBLIC_API_URL` no `.env` da API com essa URL (sem
   barra final).
4. Para OAuth em dev, abra o front pela URL do túnel (`https://xxxx.trycloudflare.com`): front e
   API ficam no mesmo origin e o cookie `HttpOnly; SameSite=Lax` do nonce funciona. Abrir o front
   em `http://localhost:5173` com a API no túnel é cross-site e o cookie não cruza — limitação de
   dev, sem enfraquecer a segurança em produção. Webhooks não dependem de cookie.
5. Reiniciar API/gateway ou trocar a URL efêmera não perde dados (MongoDB + `localStorage` do
   origin): a sessão pendente continua em `tb_oauthSessions` até o TTL e os eventos/mapeamentos
   Cakto ficam no banco.
