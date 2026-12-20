import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link2, MousePointerClick, Pencil, Plus, Copy, Trash2, ExternalLink, BarChart3 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { formatDateTime, formatNumber, formatRelative } from '@/lib/format'
import type { ShortLink } from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadError,
  Modal,
  PageHeader,
  Skeleton,
  StatCard,
} from '@/components/ui'

interface LinkForm {
  id: string | null
  title: string
  targetUrl: string
  slug: string
}

const EMPTY_FORM: LinkForm = { id: null, title: '', targetUrl: '', slug: '' }

export function Links() {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<LinkForm | null>(null)
  const [formError, setFormError] = useState('')
  const [deleting, setDeleting] = useState<ShortLink | null>(null)
  const [clicksLink, setClicksLink] = useState<ShortLink | null>(null)

  const linksQuery = useQuery({ queryKey: ['links'], queryFn: api.links.list })
  const links = linksQuery.data ?? []

  const totals = useMemo(
    () => ({
      clicks: links.reduce((sum, link) => sum + link.totalClicks, 0),
      clicks7d: links.reduce((sum, link) => sum + (link.clicks7d ?? 0), 0),
    }),
    [links],
  )

  const save = useMutation({
    mutationFn: async (data: LinkForm) => {
      const payload = {
        title: data.title.trim(),
        targetUrl: data.targetUrl.trim(),
        slug: data.slug.trim() || undefined,
      }
      if (data.id) {
        const patch: { title: string; targetUrl: string; slug?: string } = {
          title: payload.title,
          targetUrl: payload.targetUrl,
        }
        if (payload.slug) patch.slug = payload.slug
        return api.links.update(data.id, patch)
      }
      return api.links.create(payload)
    },
    onSuccess: () => {
      toast.success(form?.id ? 'Link atualizado.' : 'Link curto criado.')
      setForm(null)
      setFormError('')
      void queryClient.invalidateQueries({ queryKey: ['links'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error: Error) => setFormError(error.message),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.links.remove(id),
    onSuccess: () => {
      toast.success('Link removido.')
      setDeleting(null)
      void queryClient.invalidateQueries({ queryKey: ['links'] })
      void queryClient.invalidateQueries({ queryKey: ['automations'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  async function copy(link: ShortLink) {
    try {
      await navigator.clipboard.writeText(link.shortUrl)
      toast.success('Link copiado.')
    } catch {
      toast.error('Não foi possível copiar. Selecione e copie manualmente.')
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form) return
    if (!/^https?:\/\//i.test(form.targetUrl.trim())) {
      setFormError('Informe uma URL de destino válida começando com http:// ou https://.')
      return
    }
    if (form.slug.trim() && !/^[a-z0-9-]{3,40}$/i.test(form.slug.trim())) {
      setFormError('Slug inválido. Use de 3 a 40 caracteres entre letras, números e hífen.')
      return
    }
    setFormError('')
    save.mutate(form)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Links curtos"
        description="Links rastreados para colocar na DM. Cada acesso é contado e o IP fica apenas em hash (LGPD)."
        actions={
          <Button
            onClick={() => {
              setFormError('')
              setForm({ ...EMPTY_FORM })
            }}
          >
            <Plus size={15} /> Novo link
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Links criados" value={formatNumber(links.length)} icon={<Link2 size={16} />} tone="brand" />
        <StatCard
          label="Cliques totais"
          value={formatNumber(totals.clicks)}
          icon={<MousePointerClick size={16} />}
          tone="success"
        />
        <StatCard
          label="Cliques últimos 7 dias"
          value={formatNumber(totals.clicks7d)}
          icon={<BarChart3 size={16} />}
          tone="brand"
        />
      </div>

      {linksQuery.isError ? (
        <LoadError
          title="Não foi possível carregar seus links"
          description="Verifique sua conexão e tente novamente para ver os links curtos e os cliques."
          onRetry={() => void linksQuery.refetch()}
          retrying={linksQuery.isFetching}
        />
      ) : linksQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : links.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Link2 size={22} />}
            title="Nenhum link curto ainda"
            description="Crie um link curto apontando para seu produto, página de vendas ou WhatsApp e use a variável {{link}} nas automações."
            action={
              <Button
                onClick={() => {
                  setFormError('')
                  setForm({ ...EMPTY_FORM })
                }}
              >
                <Plus size={15} /> Criar link
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {links.map((link) => (
            <Card key={link.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-base font-semibold">{link.title || `/r/${link.slug}`}</p>
                    <Badge tone="brand">/r/{link.slug}</Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1 truncate text-xs text-ink-500">
                    <ExternalLink size={12} />
                    <span className="truncate">{link.targetUrl}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <code className="rounded-md bg-canvas px-2 py-1 text-xs text-ink-700">{link.shortUrl}</code>
                    <Button variant="ghost" size="sm" onClick={() => copy(link)}>
                      <Copy size={13} /> Copiar
                    </Button>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <Button variant="secondary" size="sm" onClick={() => setClicksLink(link)}>
                    <BarChart3 size={13} /> {formatNumber(link.totalClicks)} cliques
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setFormError('')
                      setForm({ id: link.id, title: link.title, targetUrl: link.targetUrl, slug: link.slug })
                    }}
                    aria-label="Editar link"
                  >
                    <Pencil size={15} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setDeleting(link)} aria-label="Remover link">
                    <Trash2 size={15} className="text-red-500" />
                  </Button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-ink-300/50 pt-2.5 text-[11px] text-ink-500">
                <span>{formatNumber(link.clicks7d ?? 0)} cliques nos últimos 7 dias</span>
                <span>Último clique: {link.lastClickAt ? formatRelative(link.lastClickAt) : 'nenhum'}</span>
                <span>Criado em {formatDateTime(link.createdAt)}</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(form)}
        onClose={() => {
          setForm(null)
          setFormError('')
        }}
        title={form?.id ? 'Editar link curto' : 'Novo link curto'}
        description="O slug é o final do link: comentou.app.br/r/seu-slug"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setForm(null)
                setFormError('')
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="link-form" disabled={save.isPending}>
              {save.isPending ? 'Salvando…' : 'Salvar link'}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="link-form" onSubmit={onSubmit} className="space-y-4">
            <Field label="Título (opcional)" htmlFor="link-title">
              <Input
                id="link-title"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="Ex.: Ebook gratuito"
                maxLength={120}
              />
            </Field>
            <Field label="URL de destino" htmlFor="link-target">
              <Input
                id="link-target"
                value={form.targetUrl}
                onChange={(event) => setForm({ ...form, targetUrl: event.target.value })}
                placeholder="https://seusite.com/ebook"
              />
            </Field>
            <Field
              label="Slug (opcional)"
              htmlFor="link-slug"
              hint="Deixe vazio para o Comentou gerar um código curto automaticamente."
            >
              <Input
                id="link-slug"
                value={form.slug}
                onChange={(event) => setForm({ ...form, slug: event.target.value })}
                placeholder="ebook"
                maxLength={40}
              />
            </Field>
            {formError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p> : null}
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remover link curto"
        description={deleting ? `/r/${deleting.slug}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => deleting && remove.mutate(deleting.id)} disabled={remove.isPending}>
              {remove.isPending ? 'Removendo…' : 'Remover link'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          O histórico de cliques deste link será apagado e as automações que o usam ficarão sem link curto.
        </p>
      </Modal>

      {clicksLink ? <ClicksModal link={clicksLink} onClose={() => setClicksLink(null)} /> : null}
    </div>
  )
}

function ClicksModal({ link, onClose }: { link: ShortLink; onClose: () => void }) {
  const clicksQuery = useQuery({
    queryKey: ['links', link.id, 'clicks'],
    queryFn: () => api.links.clicks(link.id),
  })
  const data = clicksQuery.data

  return (
    <Modal
      open
      onClose={onClose}
      title={`Cliques em /r/${link.slug}`}
      description={link.title || link.targetUrl}
      width="max-w-2xl"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      {clicksQuery.isError ? (
        <LoadError
          title="Não foi possível carregar os cliques"
          description="Tente novamente para ver os acessos deste link."
          onRetry={() => void clicksQuery.refetch()}
          retrying={clicksQuery.isFetching}
        />
      ) : clicksQuery.isLoading || !data ? (
        <Skeleton className="h-48" />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Cliques totais" value={formatNumber(data.totalClicks)} icon={<MousePointerClick size={16} />} tone="brand" />
            <StatCard label="Visitantes únicos" value={formatNumber(data.uniqueVisitors)} icon={<BarChart3 size={16} />} tone="success" />
            <StatCard label="Últimos 7 dias" value={formatNumber(link.clicks7d ?? 0)} icon={<Link2 size={16} />} tone="brand" />
          </div>

          {data.clicks.length === 0 ? (
            <p className="rounded-lg bg-canvas px-3 py-6 text-center text-xs text-ink-500">
              Nenhum clique registrado ainda. Divulgue o link na DM para começar a rastrear.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-ink-300/70">
              <table className="w-full text-left text-xs">
                <thead className="bg-canvas text-[11px] uppercase tracking-wide text-ink-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Quando</th>
                    <th className="px-3 py-2 font-semibold">Origem</th>
                    <th className="px-3 py-2 font-semibold">Navegador</th>
                    <th className="px-3 py-2 font-semibold">IP (hash)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-300/40">
                  {data.clicks.map((click) => (
                    <tr key={click.id}>
                      <td className="whitespace-nowrap px-3 py-2 text-ink-700">{formatDateTime(click.clickedAt)}</td>
                      <td className="max-w-[180px] truncate px-3 py-2 text-ink-500" title={click.referer ?? ''}>
                        {click.referer || 'Direto'}
                      </td>
                      <td className="max-w-[220px] truncate px-3 py-2 text-ink-500" title={click.userAgent ?? ''}>
                        {click.userAgent || '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[10px] text-ink-400">
                        {click.ipHash ? `${click.ipHash.slice(0, 12)}…` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
