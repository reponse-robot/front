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
| `/contas` | `Accounts` | `RequirePlanResource('socialAccounts')` | contas conectadas, health check, TikTok beta |
| `/links` | `Links` | `RequirePlanResource('shortLinks')` | links curtos, estatísticas e cliques |
| `/atividade` | `Activity` | `RequireAuth` | histórico com filtros/paginação; exportação CSV da página exige `exportData` |
| `/loja` | `Store` | `RequirePlanResource('store')` | serviços da loja, pedidos e planos |
| `/planos` | `Plans` | `RequireAuth` | plano atual, cota, comparação de recursos, compras |
| `/exportar` | `Export` | `RequirePlanResource('exportData')` | exportação PDF/CSV/XLSX |
| `/configuracoes` | `Settings` | `RequireAuth` | abas Perfil, Segurança, Notificações, Privacidade, Conta (`?tab=`) |
| `/gestao` | `Admin` | `RequireAuth` + `RequireAdmin` | abas Serviços, Pedidos, Usuários, Planos, Fila e webhooks |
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
  enganoso.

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

- Lista com status, conta, gatilho, canal, keywords, cooldown e link curto.
- Modal de criação/edição: nome, conta, post (opcional), gatilho (`COMMENT_ANY` ou
  `COMMENT_KEYWORD` + keywords), canal (`PUBLIC_REPLY`, `DIRECT_MESSAGE`, `BOTH`), templates de
  resposta pública e DM (um por linha, spintax), link curto, cooldown e ativo.
- Toggle rápido (`PATCH /automations/:id/toggle`) e exclusão com confirmação.
- `?nova=1` abre o modal automaticamente (link da sidebar).

### Accounts (`/contas`)

- Cards por conta: plataforma (Instagram/Facebook/TikTok), @usuário, status de saúde, último
  webhook, ativação e ações (health check, editar, remover).
- Modal de conexão/edição: plataforma, `externalId`, usuário, token (nota AES-256-GCM),
  refresh token, expiração, `metadata` (`instagramBusinessId`) e ativo.
- TikTok em beta: aviso de roadmap e bloqueio conforme recurso `tiktokBeta`.
- Limite de contas exibido a partir de `access.maxSocialAccounts`.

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
