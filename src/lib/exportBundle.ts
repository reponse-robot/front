import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import { EXPORT_UPGRADE_HINT, planLabel } from '@/lib/catalog'
import { formatDate } from '@/lib/format'
import type { ExportBundle } from '@/types'

/** Defesa em profundidade: o gerador também recusa quem não pode exportar. */
function assertCanExport(canExport: boolean): void {
  if (!canExport) throw new Error(EXPORT_UPGRADE_HINT)
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10)
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

interface Section {
  name: string
  columns: string[]
  rows: Array<Record<string, unknown>>
}

function sections(bundle: ExportBundle): Section[] {
  return [
    {
      name: 'socialAccounts',
      columns: ['id', 'platform', 'externalId', 'username', 'isActive', 'healthStatus', 'lastWebhookAt', 'createdAt'],
      rows: bundle.socialAccounts,
    },
    {
      name: 'automationRules',
      columns: [
        'id',
        'name',
        'socialAccountId',
        'postExternalId',
        'triggerType',
        'keywords',
        'actionChannel',
        'publicTemplates',
        'dmTemplates',
        'shortLinkId',
        'cooldownMinutes',
        'isActive',
        'createdAt',
      ],
      rows: bundle.automationRules,
    },
    {
      name: 'shortLinks',
      columns: ['id', 'slug', 'title', 'targetUrl', 'totalClicks', 'lastClickAt', 'createdAt'],
      rows: bundle.shortLinks,
    },
    {
      name: 'linkClicks',
      columns: ['id', 'linkId', 'slug', 'ipHash', 'userAgent', 'referer', 'clickedAt'],
      rows: bundle.linkClicks,
    },
    {
      name: 'interactionLogs',
      columns: [
        'id',
        'automationId',
        'socialAccountId',
        'platform',
        'externalUserId',
        'externalPostId',
        'commentText',
        'replySent',
        'dmSent',
        'status',
        'error',
        'createdAt',
      ],
      rows: bundle.interactionLogs,
    },
    {
      name: 'usagePeriods',
      columns: ['periodKey', 'actionsUsed', 'quota', 'updatedAt'],
      rows: bundle.usagePeriods,
    },
    { name: 'orders', columns: ['id', 'productTitle', 'amount', 'status', 'createdAt'], rows: bundle.orders },
  ]
}

function cell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return value.map((item) => String(item)).join(', ')
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/**
 * Neutraliza injeção de fórmula em CSV/planilhas: comentários de terceiros
 * podem começar com = + - @ (ou tab/CR) e virar fórmula ao abrir no Excel.
 */
function csvSafe(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

export function exportBundleToCsv(bundle: ExportBundle, plan: string, canExport: boolean): void {
  assertCanExport(canExport)
  const rows: Array<Record<string, string>> = []
  for (const section of sections(bundle)) {
    for (const row of section.rows) {
      rows.push({
        secao: section.name,
        ...Object.fromEntries(section.columns.map((column) => [column, csvSafe(cell(row[column]))])),
      })
    }
  }
  const csv = Papa.unparse(rows, { columns: ['secao', ...sections(bundle).flatMap((s) => s.columns)] })
  downloadBlob(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), `comentou-export-${plan}-${stamp()}.csv`)
}

export function exportBundleToPdf(bundle: ExportBundle, plan: string, canExport: boolean): void {
  assertCanExport(canExport)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  doc.setFontSize(18)
  doc.setTextColor('#d91a70')
  doc.text('Comentou — Exportação completa', 40, 44)
  doc.setFontSize(10)
  doc.setTextColor('#44405c')
  doc.text(
    `Conta: ${bundle.user.name} (${bundle.user.email}) · Plano: ${planLabel(plan)} · Gerado em ${formatDate(bundle.generatedAt)}`,
    40,
    62,
  )

  let startY = 84
  for (const section of sections(bundle)) {
    const shownRows = section.rows.slice(0, 500)
    const heading =
      shownRows.length < section.rows.length
        ? `${section.name} (exibindo ${shownRows.length} de ${section.rows.length}; use CSV/Excel para a lista completa)`
        : `${section.name} (${section.rows.length})`
    doc.setFontSize(12)
    doc.setTextColor('#7c3aed')
    doc.text(heading, 40, startY)
    autoTable(doc, {
      startY: startY + 8,
      head: [section.columns],
      body: shownRows.map((row) => section.columns.map((column) => cell(row[column]).slice(0, 120))),
      styles: { fontSize: 7, cellPadding: 3, overflow: 'linebreak' },
      headStyles: { fillColor: [217, 26, 112], textColor: 255, fontSize: 7 },
      margin: { left: 40, right: 40 },
    })
    const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? startY + 30
    startY = lastY + 34
    if (startY > 540) {
      doc.addPage()
      startY = 50
    }
  }

  doc.save(`comentou-export-${plan}-${stamp()}.pdf`)
}

export function exportBundleToXlsx(bundle: ExportBundle, plan: string, canExport: boolean): void {
  assertCanExport(canExport)
  const workbook = XLSX.utils.book_new()
  const summary = [
    { campo: 'Conta', valor: bundle.user.name },
    { campo: 'E-mail', valor: bundle.user.email },
    { campo: 'Plano', valor: planLabel(plan) },
    { campo: 'Gerado em', valor: formatDate(bundle.generatedAt) },
    ...sections(bundle).map((section) => ({ campo: `Registros de ${section.name}`, valor: section.rows.length })),
  ]
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(summary), 'Resumo')
  for (const section of sections(bundle)) {
    const rows = section.rows.map((row) =>
      Object.fromEntries(section.columns.map((column) => [column, cell(row[column])])),
    )
    const sheet = XLSX.utils.json_to_sheet(rows, { header: section.columns })
    XLSX.utils.book_append_sheet(workbook, sheet, section.name.slice(0, 31))
  }
  XLSX.writeFile(workbook, `comentou-export-${plan}-${stamp()}.xlsx`)
}
