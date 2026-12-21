# Design system e identidade visual — DMGo (Front)

Marca: **DMGo** — slogan *“Comentou, chegou na DM.”* A identidade usa um gradiente **teal →
azul → âmbar** (`#0d9488` → `#2563eb` → `#f59e0b`) sobre neutros azul-marinho
(`ink`/`canvas`/`surface`), substituindo a paleta anterior rosa/violeta/laranja.

## 1. Tokens de cor (`tailwind.config.ts`)

### Marca (`brand`, teal — cor primária)

| Token | Hex | Uso típico |
| --- | --- | --- |
| `brand-50` | `#ecfdfb` | fundos suaves, badges |
| `brand-100` | `#cffaf4` | seleção, ícones em círculo |
| `brand-200` | `#a5f3ea` | bordas de destaque |
| `brand-300` | `#6ee7dc` | gradientes/hover |
| `brand-400` | `#2dd4bf` | foco no dark |
| `brand-500` | `#14b8a6` | ações secundárias |
| **`brand-600`** | **`#0d9488`** | **cor primária** (botões, links, foco, tema PWA) |
| `brand-700` | `#0f766e` | hover/links em texto |
| `brand-800` | `#115e59` | texto sobre fundo claro |
| `brand-900` | `#134e4a` | detalhes |

### Acento (`accent`, azul)

`50 #eff6ff`, `100 #dbeafe`, `200 #bfdbfe`, `300 #93c5fd`, `400 #60a5fa`,
**`500 #3b82f6`**, `600 #2563eb`, `700 #1d4ed8`, `800 #1e40af`, `900 #1e3a8a`.

Usado em avisos administrativos, gradiente da marca e estados de destaque.

### Âmbar (`orange` no Tailwind, tons de âmbar/dourado)

`50 #fffbeb`, `100 #fef3c7`, `200 #fde68a`, `300 #fcd34d`, `400 #fbbf24`,
**`500 #f59e0b`**, `600 #d97706`, `700 #b45309`, `800 #92400e`, `900 #78350f`.

Usado como terceira cor do gradiente, ícones de energia/destaque e detalhes do logo e do boné do mascote.

### Neutros (CSS variables em `src/styles/globals.css`)

- `ink-300` … `ink-900`: texto, bordas e superfícies em azul-acinzentado, com contraste AA no tema claro
  (`ink-400` = `rgb(100 116 139)`).
- `canvas`: fundo da página (`rgb(247 250 252)` claro / `rgb(7 17 31)` escuro).
- `surface`: cartões e superfícies (`#ffffff` claro / `rgb(13 29 48)` escuro).
- Tema escuro via classe `.dark` no `<html>` (`darkMode: 'class'`).
- Variáveis de gráfico: `--chart-grid`, `--chart-tick`, `--chart-tick-muted`.

## 2. Gradiente e utilidades

```css
.brand-gradient      /* linear-gradient(120deg, #0d9488 0%, #2563eb 58%, #f59e0b 100%) */
.brand-gradient-text /* mesmo gradiente aplicado como texto */
```

- `AuthLayout` usa `.brand-gradient` no painel lateral de marca e exibe o novo mascote em um card
  arredondado.
- `Logo` usa o novo símbolo da marca: arco multicolorido (laranja → amarelo → coral →
  rosa/magenta) com ponta de balão de conversa e triângulo play azul periwinkle à esquerda,
  seguido do wordmark navy `DMGo` (sem ponto e sem gradiente no texto; adapta a cor no tema
  escuro). Props: `showWordmark`, `animated`.
- `SupportWhatsApp` (`WhatsAppIcon`, `WhatsAppButton`, `SupportWhatsAppCard`,
  `WhatsAppFloatingButton`): suporte oficial pelo WhatsApp **+55 (99) 98408-2145**
  (`https://wa.me/5599984082145`), usado na landing, login/autenticação, configurações do
  perfil, planos, loja e privacidade.
- `scrollbar-thin`, `text-balance` para conforto de leitura.

## 3. Tipografia e formas

- `font-sans`: Inter (texto); `font-display`: Sora (títulos `h1`–`h4`, classe `font-display`).
- `borderRadius.card = 16px`; cartões usam `Card` com `rounded-card`.
- Sombras: `shadow-card` (teal/azul suave) e `shadow-float` (modais/menus).
- Animações: `animate-fade-up` (entrada de conteúdo) e `animate-pulse-soft`.

## 4. Primitivas de UI (`src/components/ui.tsx`)

| Componente | Descrição |
| --- | --- |
| `Button` | variantes `primary` (`bg-brand-600`), `secondary`, `ghost`, `danger`, `link`; tamanhos `sm`, `md`, `lg`, `icon` |
| `Input`, `PasswordInput`, `Textarea`, `Select` | campos com foco visível (`--focus`); `PasswordInput` tem botão de olho |
| `Field` | rótulo + hint/erro + `htmlFor` |
| `Card` | superfície com borda e sombra de cartão |
| `Badge` | tons `brand`, `accent`, `success`, `warning`, `danger`, `info`, `neutral` |
| `Avatar` | iniciais do usuário com cor derivada do nome |
| `Switch` | alternador acessível com `label` |
| `Modal` | diálogo com overlay, título, descrição, `footer` e fechamento por Esc/overlay |
| `EmptyState` | estado vazio com ícone, título, descrição e ação |
| `Skeleton`, `Spinner` | carregamento |
| `PageHeader` | título, descrição e ações à direita |
| `StatCard` | KPI com rótulo, valor, hint, ícone e tom |
| `Progress` | barra de progresso (cota, uso) |
| `Segmented` | abas/segmentos genéricos (`<T extends string>`) |

Componentes de marca/layout:

- `Logo.tsx`: símbolo (arco multicolorido + play azul) + wordmark navy `DMGo`.
- `SupportWhatsApp.tsx`: ícones/CTAs de suporte via WhatsApp (`wa.me/5599984082145`).
- `AuthLayout.tsx`: layout de autenticação em duas colunas com painel gradiente, novo mascote
  (`mascote-dmgo.webp`) e slogan.
- `PrivacySeal.tsx`: selo de privacidade (`variant="compact" | "full"`), reforçando LGPD, APIs
  oficiais da Meta e tokens criptografados.
- `PlanGate.tsx`: `PlanUpgradeGate` e `RequirePlanResource`.
- `AppShell.tsx`: sidebar com grupos, topbar, card de cota, seletor de tema, menu do usuário e
  rodapé com slogan.

## 5. Voz e microcopy

- Português do Brasil, direto e acolhedor, foco em criadores e infoprodutores.
- Exemplos de tom: “Comentou, chegou na DM.”, “Conecte suas contas”, “Sua cota deste mês”.
- Termos consistentes: **automação**, **conta conectada**, **link curto**, **atividade**,
  **loja de serviços**, **plano**, **cota mensal de execuções** (1 execução = 1 comentário
  processado; evitar dizer “DMs” para a cota).
- Nunca exibir mensagens técnicas de erro (o cliente da API filtra `fetch`, `mongo`,
  `undefined`, stack, etc.).
- Identidade de e-mail: remetente `DMGo <no-reply@dmgo.com.br>`, suporte pelo WhatsApp
  **+55 (99) 98408-2145** (`https://wa.me/5599984082145`).

## 6. Acessibilidade

- Foco visível com `outline: 2px solid var(--focus)` em `:focus-visible`.
- Alvos de toque de 44px em dispositivos `pointer: coarse`.
- Contraste AA para texto secundário no tema claro; tema escuro com neutros claros.
- Navegação por teclado em modais, abas (`role="tab"`), switch com checkbox e rótulo `aria`.
- `prefers-reduced-motion` respeitado para animações (quando aplicável no CSS global).

## 7. Arquivos de marca

```
public/favicon.svg          símbolo DMGo (arco laranja/amarelo/rosa + play azul) em tile branco arredondado
public/logo-mark.svg        símbolo DMGo isolado em SVG (transparente)
public/icon-192.png         ícone PWA 192×192 (símbolo DMGo sobre branco)
public/icon-512.png         ícone PWA 512×512 (maskable, símbolo DMGo sobre branco)
public/apple-touch-icon.png ícone 180×180 (símbolo DMGo sobre branco)
public/og-image.png         imagem Open Graph 1200×630 com novo logo, slogan e mascote
public/mascote-dmgo.webp    novo mascote robô entregador (cabeça cúbica, boné âmbar, corpo branco/teal, emblema de avião de papel) — AuthLayout
public/vendas/hero-dmgo.webp   ilustração do hero da página de vendas
public/vendas/fluxo-dmgo.webp  ilustração de fluxo (comentário → robô → DM com link)
public/meta-app-icon.png    ícone 1024×1024 do app Meta (símbolo DMGo sobre branco, sem texto)
public/site.webmanifest     nome, tema #0d9488 e descrição
public/sw.js                service worker (cache do app shell, cache 'dmgo-shell-v2')
index.html                  title, meta description, theme-color #0d9488, canonical/OG https://app.dmgo.com.br/
```
