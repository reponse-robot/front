/**
 * Pré-visualização de spintax no front (o envio real usa o renderizador da API).
 * Resolve `{a|b|c}` escolhendo sempre a primeira opção para a prévia ser estável.
 */
export function resolveSpintaxPreview(input: string): string {
  let output = input
  let guard = 0
  while (/\{[^{}]*\|[^{}]*\}/.test(output) && guard < 10) {
    guard += 1
    output = output.replace(/\{([^{}]*)\}/g, (match, inner: string) => {
      if (!inner.includes('|')) return match
      const options = inner.split('|')
      return (options[0] ?? '').trim()
    })
  }
  return output
}

export function renderPreviewTemplate(
  template: string,
  vars: { nome?: string; username?: string; link?: string },
): string {
  return resolveSpintaxPreview(template)
    .replace(/\{\{\s*nome\s*\}\}/gi, vars.nome ?? 'maria')
    .replace(/\{\{\s*username\s*\}\}/gi, vars.username ?? vars.nome ?? 'maria')
    .replace(/\{\{\s*link\s*\}\}/gi, vars.link ?? 'https://seu-link-curto/r/exemplo')
}
