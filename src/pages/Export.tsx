import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { EXPORT_UPGRADE_HINT, planLabel } from '@/lib/catalog'
import { exportBundleToCsv, exportBundleToPdf, exportBundleToXlsx } from '@/lib/exportBundle'
import { formatDate } from '@/lib/format'
import { useAuth } from '@/stores/auth'
import { Badge, Button, Card, LoadError, PageHeader, Skeleton } from '@/components/ui'

const INCLUDED = [
  'Conta, plano e assinatura',
  'Contas sociais (sem tokens)',
  'Automações e templates',
  'Links curtos e cliques',
  'Histórico de interações (atividade)',
  'Uso mensal de DMs (cotas)',
  'Pedidos da loja',
]

type Format = 'pdf' | 'csv' | 'xlsx'

export function Export() {
  const user = useAuth((state) => state.user)
  const [busy, setBusy] = useState<Format | null>(null)

  const {
    data: capabilities,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['export', 'capabilities'],
    queryFn: api.exports.capabilities,
  })

  const plan = capabilities?.plan ?? user?.plan ?? 'free'
  const canExport = capabilities?.canExport === true
  const subscriptionEnd = capabilities?.currentPeriodEnd

  async function generate(format: Format) {
    if (!canExport) {
      toast.error(EXPORT_UPGRADE_HINT)
      return
    }

    setBusy(format)
    try {
      const bundle = await api.exports.all()
      if (format === 'pdf') exportBundleToPdf(bundle, plan, canExport)
      else if (format === 'csv') exportBundleToCsv(bundle, plan, canExport)
      else exportBundleToXlsx(bundle, plan, canExport)
      toast.success(`Arquivo ${format === 'pdf' ? 'PDF' : format === 'csv' ? 'CSV' : 'Excel'} gerado com sucesso.`)
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Não foi possível gerar o arquivo agora.'
      toast.error(message)
    } finally {
      setBusy(null)
    }
  }

  if (isError) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Exportar dados"
          description="Baixe uma cópia completa da sua conta. O arquivo é gerado no seu navegador; a API só entrega os dados brutos."
        />
        <LoadError
          title="Não foi possível verificar sua exportação"
          description="Não conseguimos confirmar seu plano agora. Tente novamente — não mostramos bloqueio por engano."
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader title="Exportar dados" description="Carregando seu acesso…" />
        <Skeleton className="h-36" />
        <Skeleton className="h-52" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Exportar dados"
        description="Baixe uma cópia completa da sua conta. O arquivo é gerado no seu navegador; a API só entrega os dados brutos."
        actions={
          <Badge tone={canExport ? 'success' : 'neutral'}>
            {canExport ? <CheckCircle2 size={12} /> : <Lock size={11} />}
            {planLabel(plan)}
          </Badge>
        }
      />

      <Card
        className={
          canExport
            ? 'flex flex-wrap items-center gap-3 border-brand-200 bg-brand-50/40 p-4'
            : 'flex flex-wrap items-center gap-3 border-amber-200 bg-amber-50/50 p-4'
        }
      >
        <span
          className={
            canExport
              ? 'grid h-10 w-10 place-items-center rounded-lg bg-brand-100 text-brand-700'
              : 'grid h-10 w-10 place-items-center rounded-lg bg-amber-100 text-amber-700'
          }
        >
          {canExport ? <ShieldCheck size={18} /> : <Lock size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-900">
            {canExport
              ? 'Exportação liberada no seu plano'
              : 'Exportação disponível nos planos Pro e Agência'}
          </p>
          <p className="mt-0.5 text-xs text-ink-600">
            {canExport
              ? 'Você pode baixar todos os seus dados em PDF, CSV ou Excel, quantas vezes quiser.'
              : 'No plano Criador você já tem automações, contas e links; para baixar seus dados, faça upgrade para o Pro ou a Agência.'}
            {subscriptionEnd ? ` Assinatura válida até ${formatDate(subscriptionEnd)}.` : ''}
          </p>
        </div>
        {canExport ? null : (
          <Link to="/planos">
            <Button size="sm">
              Ver planos <ArrowRight size={14} />
            </Button>
          </Link>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-100 text-brand-700">
              <FileText size={18} />
            </span>
            <div>
              <h2 className="text-base font-semibold">PDF completo</h2>
              <p className="text-xs text-ink-500">Para arquivar ou compartilhar.</p>
            </div>
          </div>
          <ul className="mt-4 flex-1 space-y-1.5 text-xs text-ink-600">
            <li>Relatório organizado por seção</li>
            <li>Automações, contas, links, cliques e interações</li>
            <li>Até 500 linhas por seção e células longas resumidas; para tudo, use CSV ou Excel</li>
          </ul>
          <Button
            className="mt-4 w-full justify-center"
            disabled={!canExport || busy !== null}
            title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            onClick={() => void generate('pdf')}
          >
            <Download size={15} />
            {busy === 'pdf' ? 'Gerando PDF…' : 'Baixar PDF completo'}
          </Button>
        </Card>

        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
              <FileSpreadsheet size={18} />
            </span>
            <div>
              <h2 className="text-base font-semibold">CSV completo</h2>
              <p className="text-xs text-ink-500">Abre no Excel ou Google Sheets.</p>
            </div>
          </div>
          <ul className="mt-4 flex-1 space-y-1.5 text-xs text-ink-600">
            <li>Uma planilha com todas as seções</li>
            <li>Coluna <strong className="text-ink-800">secao</strong> para filtrar cada tipo</li>
            <li>Separado por vírgula com acentuação UTF-8</li>
          </ul>
          <Button
            className="mt-4 w-full justify-center"
            variant="secondary"
            disabled={!canExport || busy !== null}
            title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            onClick={() => void generate('csv')}
          >
            <Download size={15} />
            {busy === 'csv' ? 'Gerando CSV…' : 'Baixar CSV completo'}
          </Button>
        </Card>

        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-100 text-blue-700">
              <FileSpreadsheet size={18} />
            </span>
            <div>
              <h2 className="text-base font-semibold">Excel (.xlsx)</h2>
              <p className="text-xs text-ink-500">Uma aba para cada seção.</p>
            </div>
          </div>
          <ul className="mt-4 flex-1 space-y-1.5 text-xs text-ink-600">
            <li>Aba de resumo com os totais</li>
            <li>Abas separadas de contas, automações e links</li>
            <li>Cliques e histórico completos</li>
          </ul>
          <Button
            className="mt-4 w-full justify-center"
            variant="secondary"
            disabled={!canExport || busy !== null}
            title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            onClick={() => void generate('xlsx')}
          >
            <Download size={15} />
            {busy === 'xlsx' ? 'Gerando Excel…' : 'Baixar Excel completo'}
          </Button>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-brand-600" />
          <h2 className="text-sm font-semibold">O que entra no arquivo</h2>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map((item) => (
            <li key={item} className="flex items-center gap-2 text-xs text-ink-600">
              <CheckCircle2 size={13} className="shrink-0 text-brand-600" />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
          A exportação é uma cópia dos dados que já estão na sua conta. O Comentou não envia esses arquivos por
          e-mail nem compartilha com terceiros. Tokens de acesso das contas conectadas nunca são incluídos. Quando o
          recurso não está no seu plano (disponível no Pro e na Agência), os botões ficam desabilitados e a API também
          recusa a geração.
        </p>
      </Card>
    </div>
  )
}
