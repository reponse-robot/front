# DMGo — Front

> **Comentou, chegou na DM.** Painel do DMGo: automações de comentário → DM para Instagram
> e Facebook, contas conectadas, links curtos com rastreamento, loja de serviços, planos,
> exportação e administração.

Stack: **React 19 + Vite 6 + TypeScript + Tailwind CSS + React Router 7 + TanStack Query +
Zustand + Recharts**.

## Como rodar

```bash
npm install
cp .env.example .env   # VITE_API_URL vazio = mesma origem (/api)
npm run dev            # Vite em http://localhost:5173 com proxy /api -> http://localhost:2222
```

Scripts:

| Script | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento Vite |
| `npm run build` | `tsc --noEmit && vite build` |
| `npm run preview` | pré-visualização do build |
| `npm run lint` | `tsc --noEmit` (verificação de tipos) |

Configure `VITE_API_URL` com a URL pública da API em produção. O `.env.production` versionado
já define `https://api.dmgo.com.br` (carregado automaticamente por `vite build`); o front em
produção fica em `https://app.dmgo.com.br`. Em
desenvolvimento, deixe vazio (o proxy do Vite encaminha `/api` para `http://localhost:2222`, porta
`PORT` da API). Para testar OAuth/webhooks com a URL HTTPS do ngrok estático, suba o gateway
same-site da API (`npm run dev:gateway` na API) e abra o front pela URL do túnel — detalhes em
`../API/docs/AMBIENTE_E_CONFIGURACAO.md`.

Os CTAs de plano usam os links de checkout da Cakto. As URLs oficiais dos 3 planos já ficam
embutidas como padrão em `src/lib/checkout.ts` (funcionam em dev local e no build de produção) e
podem ser sobrescritas em `.env` / `.env.production` por `VITE_CHECKOUT_CRIADOR`,
`VITE_CHECKOUT_PRO` e `VITE_CHECKOUT_AGENCIA`. O `.env.production` versionado aponta
`VITE_API_URL=https://api.dmgo.com.br`; no build de produção o Vite carrega esse arquivo
automaticamente (`vite build --mode production`). Sem nenhuma URL válida, a página de vendas leva
o visitante abre um e-mail para o suporte (`mailto:`). Não existe cadastro público: contas são
criadas pelo administrador ou automaticamente pelo webhook da Cakto.

| Plano | Link de checkout |
| --- | --- |
| Criador | `https://pay.cakto.com.br/vfad4pv_1515405` |
| Pro | `https://pay.cakto.com.br/yovsxai_1515432` |
| Agência | `https://pay.cakto.com.br/xf3pcdd_1515453` |

## Funcionalidades

- **Landing de vendas** (`/assinar`): página pública mobile-first com ilustrações próprias
  (`public/vendas/hero-dmgo.webp` e `fluxo-dmgo.webp`), dor, como funciona, recursos,
  simulador de volume, 3 planos dinâmicos (`GET /catalog/plans`), FAQ e CTA fixo no rodapé no
  mobile. Visitante em `/` é levado para `/assinar`; usuário logado vê o painel.
- **Painel** (`/`): resumo, cota mensal de **execuções** (1 execução = 1 comentário processado),
  KPIs, onboarding, banner de alerta de cota (70/90/100%), gráficos (recurso `analytics` no
  Pro/Agência) e atividade recente. Autenticado sem plano ativo é redirecionado para `/planos`.
- **Automações** (`/automacoes`): regras por conta social, gatilho por palavra-chave ou qualquer
  comentário, canal (resposta pública, DM ou ambos), templates com spintax, link rastreável,
  cooldown e ativação. O post específico (opcional) aceita **link completo do Instagram/Facebook
  ou ID**, com botão **Usar este link** (resolve via API e mostra preview) e seletor **Selecionar
  dos últimos posts** da conta (caption, data e tipo); falha na resolução não salva o link cru e
  falha ao listar posts mantém o preenchimento manual por ID/link. No modal há **modelos prontos**
  (link, material, cupom, atendimento, aula), **prévia da conversa** (comentário + DM com spintax
  e variáveis resolvidos) e, no card, **Duplicar** (cópia pausada para revisão).
- **Contas conectadas** (`/contas`): conexão automática oficial da Meta (**“Conectar com
  Instagram/Facebook”** → OAuth com seleção de Páginas e Instagram Professional), conexão manual
  como opção secundária “Conexão manual (avançado)”, tokens criptografados na API (AES-256-GCM),
  health check, status de webhook; TikTok como beta no roadmap. Sem OAuth configurado na API, o
  botão automático fica indisponível e a conexão manual continua funcionando.
- **Links curtos** (`/links`): criação de slugs, cópia da URL, estatísticas de cliques e
  visitantes únicos.
- **Atividade** (`/atividade`, recurso `automations`): histórico filtrável e paginado com
  detalhes de cada interação; exportação CSV da página para planos com `exportData`.
- **Loja de serviços** (`/loja`, recurso `store`): serviços (cursos, orientações, acompanhamentos,
  consultorias), pedidos e cards dos 3 planos pagos.
- **Meu plano** (`/planos`): paywall/plano atual, cota de execuções, comparação de recursos,
  cards dos 3 planos (Criador, Pro e Agência) com checkout Cakto e histórico.
- **Disparos em lote** (`/disparos`, recurso `broadcasts`): campanhas para os contatos que já
  interagiram com a conta, com fila FIFO em MongoDB, lotes de 100 contatos a cada 15 minutos,
  pausa/retomada/cancelamento, confirmação de ritmo/cota e pausa automática em cota esgotada,
  token inválido ou muitas falhas. Disponível nos planos Pro e Agência.
- **Exportar dados** (`/exportar`, recurso `exportData`): PDF, CSV e XLSX gerados no navegador
  (planos Pro e Agência; admin tem acesso total e sempre exporta).
- **Configurações** (`/configuracoes`): perfil, senha, resumo semanal por e-mail, privacidade
  (LGPD) e exclusão de conta.
- **Gestão** (`/gestao`, admin): serviços, pedidos, usuários (senha manual ou gerada
  automaticamente com envio de credenciais por e-mail), planos (recursos, cota, contas) e
  fila/webhooks — incluindo status do webhook Cakto, mapeamento produto/oferta → plano pago
  (Criador/Pro/Agência), eventos com filtro/busca/paginação, Reprocessar, payload sanitizado e
  exclusão.
- **Recuperação de senha**: link “Esqueci a senha” na tela de login envia token de uso único
  (1 hora), apagado atomicamente assim que a nova senha é definida.

## Rotas

| Rota | Acesso |
| --- | --- |
| `/login`, `/esqueci-senha`, `/redefinir-senha`, `/validate`, `/privacidade`, `/assinar` | público (`/cadastro` redireciona para `/login`; login tem link **Assinar** → `/assinar`) |
| `/`, `/planos`, `/configuracoes` | autenticado (em `/`, exige plano ativo; sem plano vai para `/planos`) |
| `/automacoes`, `/atividade` | recurso `automations` |
| `/contas` | recurso `socialAccounts` |
| `/links` | recurso `shortLinks` |
| `/disparos` | recurso `broadcasts` |
| `/loja` | recurso `store` |
| `/exportar` | recurso `exportData` |
| `/gestao` | admin |

Detalhes em [`docs/ROTAS_E_NAVEGACAO.md`](docs/ROTAS_E_NAVEGACAO.md).

## Identidade visual

Marca **DMGo** com gradiente **teal (`#0d9488`) → azul (`#2563eb`) → âmbar (`#f59e0b`)** sobre
neutros navy, tema claro/escuro e tokens em `tailwind.config.ts` / `src/styles/globals.css`.
O novo mascote robô entregador (cabeça cúbica, boné âmbar, emblema de avião de papel) está em
`public/mascote-dmgo.webp` e nas ilustrações `public/vendas/hero-dmgo.webp` e `fluxo-dmgo.webp`;
ícones PWA, favicon, ícone do app Meta e Open Graph em `public/`. Detalhes em
[`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [`docs/ADMINISTRACAO.md`](docs/ADMINISTRACAO.md) | ambiente administrativo, planos, usuários, fila/webhooks e Cakto, gate de recursos |
| [`docs/ROTAS_E_NAVEGACAO.md`](docs/ROTAS_E_NAVEGACAO.md) | rotas, guards, navegação e páginas |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | tokens, componentes de UI, marca e acessibilidade |
| [`docs/INTEGRACAO_API.md`](docs/INTEGRACAO_API.md) | cliente HTTP, erros, sessão, React Query |
| [`docs/COMPONENTES_E_ESTADO.md`](docs/COMPONENTES_E_ESTADO.md) | componentes, stores, utilitários e PWA |
| [`docs/EXPORTACAO.md`](docs/EXPORTACAO.md) | geração de PDF/CSV/XLSX e regras de acesso |

Regras de projeto e decisões transversais ficam em [`../docs/`](../docs/). A documentação
completa da API está em [`../API/docs/`](../API/docs/).

## Estrutura

```
FRONT/
├── public/               favicon, ícones PWA, og-image, manifest, service worker, vendas/ (ilustrações)
├── src/
│   ├── components/       ui.tsx, AppShell, AuthLayout, Logo, PlanGate, PrivacySeal
│   ├── hooks/            usePlanAccess
│   ├── lib/              api, catalog, checkout, exportBundle, format, spintax, utils
│   ├── pages/            Landing, Dashboard, Automations, Accounts, Links, Activity, Plans, Store,
│   │                     Export, Settings, Admin, Privacy, Login, ValidateEmail, …
│   ├── stores/           auth, theme
│   ├── styles/           globals.css
│   ├── App.tsx           rotas + providers
│   ├── main.tsx          bootstrap + PWA
│   └── types.ts          contratos de domínio
├── docs/                 documentação do front
├── tailwind.config.ts
├── vite.config.ts
└── vercel.json
```
