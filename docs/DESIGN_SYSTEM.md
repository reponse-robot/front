# Design system e identidade visual — Comentou (Front)

Marca: **Comentou** — slogan *“Comentou, chegou na DM.”* A identidade usa um gradiente vivo
inspirado nas cores do Instagram/Facebook/TikTok: rosa magenta (`brand`), violeta (`accent`) e
laranja (`orange`), com neutros levemente arroxeados (`ink`/`canvas`/`surface`).

## 1. Tokens de cor (`tailwind.config.ts`)

### Marca (`brand`, rosa/magenta — base Instagram)

| Token | Hex | Uso típico |
| --- | --- | --- |
| `brand-50` | `#fff0f6` | fundos suaves, badges |
| `brand-100` | `#ffe0ec` | seleção, ícones em círculo |
| `brand-200` | `#ffc2d9` | bordas de destaque |
| `brand-300` | `#ff94bd` | gradientes/hover |
| `brand-400` | `#fb5c99` | foco no dark |
| `brand-500` | `#f02d7d` | ações secundárias |
| **`brand-600`** | **`#d91a70`** | **cor primária** (botões, links, foco, tema PWA) |
| `brand-700` | `#b3155c` | hover/links em texto |
| `brand-800` | `#8f144c` | texto sobre fundo claro |
| `brand-900` | `#761540` | detalhes |

### Acento (`accent`, violeta)

`50 #f5f2ff`, `100 #ece6ff`, `200 #d9ceff`, `300 #bea8ff`, `400 #9c7bff`,
**`500 #7c3aed`**, `600 #6d28d9`, `700 #5b21b6`, `800 #4c1d95`, `900 #3b1578`.

Usado em avisos administrativos, gradiente da marca e estados de destaque.

### Laranja (`orange`)

`50 #fff7ed`, `100 #ffedd5`, `200 #fed7aa`, `300 #fdba74`, `400 #fb923c`,
**`500 #f97316`**, `600 #ea580c`, `700 #c2410c`, `800 #9a3412`, `900 #7c2d12`.

Usado como terceira cor do gradiente, ícones de energia/destaque e detalhes do logo.

### Neutros (CSS variables em `src/styles/globals.css`)

- `ink-300` … `ink-900`: texto, bordas e superfícies, com contraste AA no tema claro
  (`ink-400` = `rgb(112 104 138)`).
- `canvas`: fundo da página (`#faf7fd` claro / `rgb(14 10 26)` escuro).
- `surface`: cartões e superfícies (`#ffffff` claro / `rgb(24 18 42)` escuro).
- Tema escuro via classe `.dark` no `<html>` (`darkMode: 'class'`).
- Variáveis de gráfico: `--chart-grid`, `--chart-tick`, `--chart-tick-muted`.

## 2. Gradiente e utilidades

```css
.brand-gradient      /* linear-gradient(120deg, #d91a70 0%, #7c3aed 58%, #f97316 100%) */
.brand-gradient-text /* mesmo gradiente aplicado como texto */
```

- `AuthLayout` usa `.brand-gradient` no painel lateral de marca.
- `Logo` aplica o gradiente no tile arredondado do símbolo (balão de comentário branco com raio
  de DM em rosa e ponto laranja). Props: `showWordmark`, `animated`.
- `scrollbar-thin`, `text-balance` para conforto de leitura.

## 3. Tipografia e formas

- `font-sans`: Inter (texto); `font-display`: Sora (títulos `h1`–`h4`, classe `font-display`).
- `borderRadius.card = 16px`; cartões usam `Card` com `rounded-card`.
- Sombras: `shadow-card` (rosa/violeta suave) e `shadow-float` (modais/menus).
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

- `Logo.tsx`: símbolo + wordmark “Comentou” (variantes de tamanho/tema).
- `AuthLayout.tsx`: layout de autenticação em duas colunas com painel gradiente e slogan.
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
- Identidade de e-mail: remetente `Comentou <no-reply@comentou.app.br>`, suporte
  `contato@comentou.app.br`.

## 6. Acessibilidade

- Foco visível com `outline: 2px solid var(--focus)` em `:focus-visible`.
- Alvos de toque de 44px em dispositivos `pointer: coarse`.
- Contraste AA para texto secundário no tema claro; tema escuro com neutros claros.
- Navegação por teclado em modais, abas (`role="tab"`), switch com checkbox e rótulo `aria`.
- `prefers-reduced-motion` respeitado para animações (quando aplicável no CSS global).

## 7. Arquivos de marca

```
public/favicon.svg          balão com gradiente rosa→violeta, coração e ponto laranja
public/icon-192.png         ícone PWA 192×192
public/icon-512.png         ícone PWA 512×512 (maskable)
public/apple-touch-icon.png ícone 180×180
public/og-image.png         imagem Open Graph 1200×630 com slogan
public/login-robot.webp     robô mascote original do Comentou (cutout transparente) usado no painel de marca do AuthLayout
public/meta-app-icon.png    ícone 1024×1024 do app Meta (robô em close no gradiente da marca, sem texto)
public/site.webmanifest     nome, tema #d91a70 e descrição
public/sw.js                service worker (cache do app shell, cache 'comentou-shell-v1')
index.html                  title, meta description, theme-color, Open Graph/Twitter
```
