// Public origin used in links sent outside the browser (QR codes, WhatsApp, e-mails).
// Configured with the SANKOFA_PUBLIC_URL server variable; preview hosts are never accepted.

/** Reserved primary address of this project (used only when SANKOFA_PUBLIC_URL is not set). */
export const PRIMARY_PUBLIC_URL = 'https://sankofaone.com';

const PREVIEW_HOST = /(^|\.)lovableproject(-dev)?\.com$|(^|\.)beta\.lovable\.dev$/;
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--|^project--.+-dev$/;

/** Returns an error message, or null when the value is a stable public HTTPS origin. */
export function publicUrlError(raw: string | undefined | null): string | null {
  if (!raw || !raw.trim()) return 'Adresse manquante.';
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return 'Adresse invalide.'; }
  if (url.protocol !== 'https:') return 'L’adresse doit commencer par https://.';
  if (url.username || url.password) return 'L’adresse ne doit pas contenir d’identifiants.';
  if ((url.pathname && url.pathname !== '/') || url.search || url.hash) return 'Indique seulement l’origine (https://domaine), sans chemin ni paramètres.';
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || /^[0-9.]+$/.test(host) || host.includes(':') || !host.includes('.')) return 'Adresse locale ou IP refusée.';
  if (PREVIEW_HOST.test(host) || PREVIEW_LABEL.test(host.split('.')[0] ?? '')) return 'Une adresse de prévisualisation ne peut pas servir d’adresse publique.';
  return null;
}

/** Other addresses that serve this same site: payment pages send people back to the primary one. */
const OWN_ALIASES = new Set(['sankofaone.lovable.app', 'www.sankofaone.com']);

/** Server-side base of payment return and confirmation addresses, from PUBLIC_APP_URL; null when not configured. */
export function paymentBaseUrl(raw: string | undefined = process.env['PUBLIC_APP_URL']): string | null {
  if (!raw || publicUrlError(raw)) return null;
  const url = new URL(raw.trim());
  return OWN_ALIASES.has(url.hostname) ? PRIMARY_PUBLIC_URL : url.origin;
}

/** Server-side: validated SANKOFA_PUBLIC_URL origin, else the project's primary address. */
export function publicBaseUrl(): string {
  const raw = typeof process !== 'undefined' ? process.env['SANKOFA_PUBLIC_URL'] : undefined;
  return raw && !publicUrlError(raw) ? new URL(raw.trim()).origin : PRIMARY_PUBLIC_URL;
}
