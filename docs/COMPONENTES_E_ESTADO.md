# Componentes, estado e utilitários — Front

## 1. Organização

```
FRONT/src/
├── App.tsx                 rotas, guards, QueryClient, SessionBootstrap, Toaster
├── main.tsx                bootstrap, tema inicial e registro do service worker (PROD)
├── components/
│   ├── ui.tsx              primitivas (Button, Card, Modal, Field, Switch, …)
│   ├── AppShell.tsx        layout autenticado + navegação + cota
│   ├── AuthLayout.tsx      layout de login/recuperação/validação com painel gradiente
│   ├── Logo.tsx            marca DMGo (SVG + wordmark)
│   ├── PlanGate.tsx        RequirePlanResource + PlanUpgradeGate
│   └── PrivacySeal.tsx     selo de privacidade (compact/full)
├── hooks/
│   └── usePlanAccess.ts    react-query de GET /plan/access
├── lib/
│   ├── api.ts              cliente HTTP tipado + ApiError
│   ├── catalog.ts          labels, normalização de plano, canAccessResource
│   ├── exportBundle.ts     geração de CSV/PDF/XLSX no navegador
│   ├── format.ts           datas, moeda, números, percentual
│   └── utils.ts            cn(), iniciais
├── pages/                  uma página por rota (ver ROTAS_E_NAVEGACAO.md)
├── stores/
│   ├── auth.ts             sessão persistida (dmgo.auth) + migração legada
│   └── theme.ts            tema claro/escuro (dmgo.theme) + migração legada
├── styles/globals.css      tokens CSS, dark mode, utilitários
└── types.ts                contratos de domínio
```

## 2. Estado

| Tipo de estado | Onde | Observação |
| --- | --- | --- |
| Sessão (user + token) | `stores/auth.ts` (Zustand persist) | fonte para `RequireAuth` e `RequireAdmin` |
| Tema | `stores/theme.ts` (hook local + localStorage) | aplica `.dark` no `<html>` antes do primeiro render; só persiste em `dmgo.theme` quando o usuário alterna (primeira visita segue o sistema) |
| Dados do servidor | React Query | cache, refetch e invalidação por chave |
| Acesso ao plano | `usePlanAccess()` | cache de 60s; compartilhado por AppShell e guards |
| Formulários/modais | estado local dos componentes | validação no cliente + erros da API |

Não há estado global adicional (Redux ou Context). Dados do usuário logado são atualizados com
`updateUser` após mutações de perfil/preferências e revalidados por `SessionBootstrap`.

## 3. Componentes principais

### `AppShell`

- Busca `usePlanAccess()`, `useAuth()` e `useTheme()`.
- Renderiza sidebar (desktop) e drawer (mobile) com os grupos descritos em
  `ROTAS_E_NAVEGACAO.md`; itens com recurso bloqueado ganham ícone `Lock` e ficam visualmente
  atenuados.
- Card de cota com barra `.brand-gradient`, percentual usado e restante (`monthlyActionsRemaining`)
  e validade do Gift/assinatura; estado vencido mostra “Plano vencido” + “Renovar plano →”.
- **Modal global de plano vencido** (`planAccess.expired && !isAdmin` e rota ≠ `/planos`, ou
  `/planos` quando veio do redirecionamento da raiz com `state.planExpired`), dispensável, com
  CTA “Renovar plano” → `/planos`.
- Botão “Nova automação” → `/automacoes?nova=1`.
- Topbar com botão de menu (mobile), título da página atual, alternador de tema e menu do
  usuário (Configurações, Privacidade, Sair).
- Rodapé com slogan e `PrivacySeal` compacto.

### `PlanGate`

- `RequirePlanResource({ resource, children })`: usa `usePlanAccess()`; enquanto carrega mostra
  os filhos; se bloqueado mostra `PlanUpgradeGate`.
- `PlanUpgradeGate({ resource, access })`: card centralizado com cadeado, badge do plano atual,
  nome do recurso e CTAs para `/planos` e “Voltar ao painel” (`/`); quando `access.expired`, o
  texto diferencia Gift vencido de assinatura vencida, o CTA vira **“Renovar plano”** e orienta a
  reativar as automações manualmente depois de pagar.

### `PrivacySeal`

- `variant="compact"` (padrão): linha curta com link para `/privacidade`.
- `variant="full"`: bloco destacado com texto sobre AES-256-GCM, IP em hash e APIs oficiais da
  Meta. Usado em Configurações → Privacidade e na página `/privacidade`.

### `AuthLayout`

- Duas colunas: painel de marca com `.brand-gradient`, headline, novo mascote DMGo em
  `/mascote-dmgo.webp` (robô entregador de cabeça cúbica, boné âmbar e emblema de avião de papel,
  fundo navy/teal) em card arredondado, bullets de valor e rodapé; à direita o formulário em cartão.
- Inclui `PrivacySeal` compacto.

### Primitivas (`ui.tsx`)

`Button`, `Input`, `PasswordInput`, `Textarea`, `Select`, `Field`, `Card`, `Badge`, `Avatar`,
`Switch`, `Modal`, `EmptyState`, `Skeleton`, `LoadError`, `Spinner`, `PageHeader`, `StatCard`,
`Progress`, `Segmented`. Detalhes visuais em `DESIGN_SYSTEM.md`.

- `Modal`: prende o foco (Tab/Shift+Tab) no diálogo, foca o primeiro campo (ou primeiro
  acionável), fecha com Escape e restaura o foco no elemento anterior ao fechar.
- `Field`: o erro é anunciado com `role="alert"` e `id="<htmlFor>-error"`.
- `LoadError`: estado de erro de carregamento com botão “Tentar novamente” (evita confundir
  falha com lista vazia).

## 4. Utilitários (`lib/`)

### `catalog.ts`

- `SLOGAN = 'Comentou, chegou na DM.'`; o suporte fica em `lib/support.ts`
  (`SUPPORT_WHATSAPP_NUMBER`, `SUPPORT_WHATSAPP_DISPLAY`, `supportWhatsAppUrl`) e em
  `components/SupportWhatsApp.tsx`.
- `PLAN_RESOURCE_LABELS` (7 recursos), `PRODUCT_TYPE_LABELS`/`PLURALS`,
  `ORDER_STATUS_LABELS`/`TONES`, `INTERACTION_STATUS_LABELS`/`TONES`, `PLATFORM_LABELS`.
- `normalizePlan` (`plus`/`basic` → `criador`), `planLabel`, `isPaidPlan`, `canExportData`.
- `canAccessResource(access, resource)` (fail-closed: `access?.resources[resource] === true`;
  ausente/erro bloqueia).
- `EXPORT_UPGRADE_HINT`, `formatQuota`.

### `format.ts`

`formatCurrency`, `formatNumber`, `formatPercent`, `formatDate`, `formatDateTime` e helpers de
data em pt-BR.

### `utils.ts`

`cn(...classes)` (clsx + tailwind-merge) e `initials(name)` para avatares.

## 5. PWA, cache e cabeçalhos de segurança

- `vercel.json` além do rewrite da SPA aplica `Content-Security-Policy` restritiva (`script-src
  'self'`, sem scripts inline; `style-src` inclui `'unsafe-inline'` e `fonts.googleapis.com`),
  `Strict-Transport-Security`, `Permissions-Policy`, `X-Content-Type-Options`,
  `Referrer-Policy` e `X-Frame-Options`. O JSON-LD inline foi removido do `index.html` para
  manter `script-src 'self'`.
- Fontes Inter/Sora vêm do Google Fonts (divulgado na página de privacidade).

- `main.tsx` aplica o tema resolvido antes de renderizar e registra `/sw.js` apenas em produção.
- `public/sw.js` (cache `dmgo-shell-v1`) guarda somente o app shell e arquivos estáticos;
  **não** armazena respostas da API.
- `public/site.webmanifest` define nome (`DMGo`), cores (`theme_color #0d9488`, `background_color #f7fafc`)
  e ícones 192/512 + SVG.

## 6. Convenções de código

- TypeScript estrito (`tsconfig.json`), sem `any` desnecessário; imports com alias `@/`.
- Componentes funcionais com hooks; efeitos colaterais em `useEffect`/mutações.
- Textos em pt-BR; classes Tailwind com tokens (`brand`, `accent`, `orange`, `ink`, `canvas`,
  `surface`), sem cores hardcoded fora dos tokens (exceções pontuais para estados semânticos
  como vermelho/âmbar/verde).
- Ícones de `lucide-react`.
- Toasts de feedback com `sonner`; erros de formulário inline.
- Comentários em português quando explicam decisão de produto/regra de negócio.
