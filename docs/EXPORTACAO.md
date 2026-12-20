# Exportação de dados — Front

A exportação completa é gerada **no navegador** a partir do bundle retornado por
`GET /api/v1/export/all` (`api.exports.all()`). Nenhum arquivo é montado no servidor. A API
entrega os dados brutos e valida o recurso `exportData`; o front valida novamente por UX e por
defesa em profundidade.

## 1. Fluxo em `/exportar` (`src/pages/Export.tsx`)

1. `GET /export/capabilities` (`api.exports.capabilities()`) informa `canExport`, `plan`,
   `resources`, `formats`, `subscriptionStatus` e `currentPeriodEnd`.
2. A rota já está envolvida por `RequirePlanResource('exportData')`; além disso a página usa
   `canExport = capabilities?.canExport === true` para habilitar os botões.
3. Ao clicar em **PDF**, **CSV** ou **XLSX**:
   - se `!canExport`, mostra toast com `EXPORT_UPGRADE_HINT` e não chama a API;
   - chama `api.exports.all()` (que exige `exportData` no servidor, sem bypass de admin);
   - chama a função geradora correspondente passando `canExport`.
4. Free e assinatura paga vencida veem o card de upgrade e botões desabilitados.

## 2. Geração (`src/lib/exportBundle.ts`)

Funções exportadas:

| Função | Biblioteca | Arquivo gerado |
| --- | --- | --- |
| `exportBundleToCsv(bundle, plan, canExport)` | `papaparse` + BOM UTF-8 | `comentou-export-<plan>-<yyyy-mm-dd>.csv` |
| `exportBundleToPdf(bundle, plan, canExport)` | `jspdf` + `jspdf-autotable` | `comentou-export-<plan>-<yyyy-mm-dd>.pdf` |
| `exportBundleToXlsx(bundle, plan, canExport)` | `xlsx` (SheetJS) | `comentou-export-<plan>-<yyyy-mm-dd>.xlsx` |

Cada função chama `assertCanExport(canExport)` na primeira linha e lança erro se `false` — o
gate não depende apenas do botão.

### Seções exportadas

`const sections(bundle)` monta as seções a partir do bundle:

- conta/usuário;
- contas sociais (sem tokens — a API já remove `accessTokenEnc`/`refreshTokenEnc`);
- automações (`automationRules`);
- links curtos (`shortLinks`);
- cliques (`linkClicks`);
- interações (`interactionLogs`);
- cotas mensais (`usagePeriods`);
- pedidos (`orders`).

Formatos:

- **CSV**: um único arquivo com coluna `secao` + colunas da seção; BOM `\ufeff` para acentos no
  Excel; células normalizadas por `cell()` e neutralizadas por `csvSafe()` (prefixo `'` quando
  começam com `=`, `+`, `-`, `@`, tab ou CR, evitando injeção de fórmula a partir de comentários
  de terceiros). CSV completo, sem limite de linhas.
- **PDF**: tabela por seção com cabeçalho e paginação automática do `autotable`. Limite de 500
  linhas por seção e 120 caracteres por célula; quando há corte, o título da seção mostra
  “exibindo 500 de N; use CSV/Excel para a lista completa” (o card da página também avisa).
- **XLSX**: uma aba por seção (nomes truncados/únicos) com cabeçalhos em negrito e largura
  ajustada; completo, sem limite de linhas.

## 3. Exportação de Atividade

Em `/atividade`, o botão **Exportar página CSV** gera um CSV apenas com as linhas visíveis da
página atual (`comentou-atividade-<yyyy-mm-dd>.csv`). Ele só aparece/habilita quando
`access.canExport === true && access.resources.exportData === true`; caso contrário fica
bloqueado com dica de upgrade.

## 4. Direito LGPD (JSON)

Independente do plano e do recurso `exportData`, o titular pode baixar uma cópia JSON dos seus
dados em:

- **Configurações → Privacidade** (`GET /users/me/data`), ou
- **`/privacidade`** (botão “Baixar meus dados”, quando logado).

Arquivo: `comentou-meus-dados-<yyyy-mm-dd>.json`, com `JSON.stringify(bundle, null, 2)`.

## 5. Regras de acesso

| Situação | `/exportar` | `GET /export/all` | JSON LGPD |
| --- | --- | --- | --- |
| Free | bloqueado (gate + botões) | 403 | liberado |
| Criador / Pro / Agência | liberado | 200 | liberado |
| Assinatura paga vencida | bloqueado (vira Free) | 403 | liberado |
| Admin com `exportData` no plano | liberado | 200 | liberado |
| Admin sem `exportData` no plano | bloqueado (sem bypass) | 403 | liberado |

## 6. Checklist

- Free não consegue baixar PDF/CSV/XLSX nem chamando a API diretamente.
- Criador/Pro/Agência baixam os três formatos com todas as seções e nome de arquivo correto.
- Admin sem recurso de exportação vê o gate e recebe 403 da API.
- Nenhum token de conta social aparece nos arquivos.
- Download JSON funciona em qualquer plano.
