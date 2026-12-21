export const SUPPORT_WHATSAPP_NUMBER = '5599984082145'
export const SUPPORT_WHATSAPP_DISPLAY = '+55 (99) 98408-2145'

/**
 * Monta um link do WhatsApp para o suporte do DMGo.
 * O texto é opcional e abre pré-preenchido na conversa.
 */
export function supportWhatsAppUrl(message?: string): string {
  const base = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`
  if (!message) return base
  return `${base}?text=${encodeURIComponent(message)}`
}
