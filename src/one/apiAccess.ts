// SANKOFA ONE public API — browser-safe rules shared by the API handler, the back-office and the client consent screen.
// Third-party applications authenticate with a key issued by global admins; client data is readable only through
// a grant given by the business owner. Nothing here authorizes an official filing.
export const API_VERSION = '2026-11-11';
export const API_BASE_PATH = '/api/public/v1';

export type ApiScope = 'catalog:read' | 'dossiers:read' | 'documents:read' | 'webhooks:manage' | 'leads:write' | 'dossiers:write';
export const API_SCOPES: { id: ApiScope; label: string; needsGrant: boolean }[] = [
  { id: 'catalog:read', label: 'Lire les informations publiques (pays, tarifs, niveaux de service, simulateur)', needsGrant: false },
  { id: 'dossiers:read', label: 'Lire l’entreprise et l’état de ses démarches', needsGrant: true },
  { id: 'documents:read', label: 'Lire la liste de ses documents (sans leur contenu)', needsGrant: true },
  { id: 'webhooks:manage', label: 'Recevoir des alertes signées quand une démarche change', needsGrant: false },
  { id: 'leads:write', label: 'Envoyer des prospects à SANKOFA ONE (la personne accepte elle-même)', needsGrant: false },
  { id: 'dossiers:write', label: 'Envoyer des dossiers à préparer (la personne accepte elle-même ; jamais déposés automatiquement)', needsGrant: false },
];
export const GRANTABLE_SCOPES = API_SCOPES.filter(s => s.needsGrant).map(s => s.id);
/** Scopes that touch personal data: a key with one of them needs the reference of a signed agreement. */
export const AGREEMENT_SCOPES: ApiScope[] = [...GRANTABLE_SCOPES, 'leads:write', 'dossiers:write'];
export const scopeLabel = (s: string) => API_SCOPES.find(x => x.id === s)?.label ?? s;

export type ApiFamily = 'ADMINISTRATION' | 'PAYMENT' | 'FINANCE' | 'PARTNER' | 'MESSAGING' | 'MOBILE';
export const API_FAMILIES: [ApiFamily, string][] = [
  ['ADMINISTRATION', 'Administration'], ['PAYMENT', 'Paiement'], ['FINANCE', 'Comptabilité, banque, assurance'],
  ['PARTNER', 'Partenaire, place de marché'], ['MESSAGING', 'Messagerie'], ['MOBILE', 'Application SANKOFA ONE'],
];

/** Keeps only known scopes, without duplicates, in catalogue order. */
export function sanitizeScopes(raw: unknown, allowed: readonly string[] = API_SCOPES.map(s => s.id)): ApiScope[] {
  const list = Array.isArray(raw) ? raw.filter((s): s is string => typeof s === 'string') : [];
  return API_SCOPES.map(s => s.id).filter(id => list.includes(id) && allowed.includes(id));
}

/** Key format: sk1_<8-char prefix>_<secret>. Only the prefix and a SHA-256 hash are stored. */
export function parseApiKey(raw: string | null | undefined): { prefix: string } | null {
  const m = /^sk1_([a-z0-9]{8})_[A-Za-z0-9_-]{40,64}$/.exec(String(raw ?? '').trim());
  return m ? { prefix: m[1]! } : null;
}
export const PUBLIC_ID_RE = /^app_[a-z0-9]{10}$/;

export type WebhookEvent = 'dossier.updated' | 'document.created' | 'document.signed' | 'formalization.event' | 'grant.revoked';
export const WEBHOOK_EVENTS: { id: WebhookEvent; label: string; scope: ApiScope }[] = [
  { id: 'dossier.updated', label: 'Une démarche ou un dossier a changé', scope: 'dossiers:read' },
  { id: 'formalization.event', label: 'Étape de formalisation enregistrée', scope: 'dossiers:read' },
  { id: 'document.created', label: 'Nouveau document dans le coffre', scope: 'documents:read' },
  { id: 'document.signed', label: 'Document signé', scope: 'documents:read' },
  { id: 'grant.revoked', label: 'Le client a retiré son autorisation', scope: 'dossiers:read' },
];
/** Maps an audit action to a thin public event (no personal data in the payload). */
export function eventForAction(action: string): WebhookEvent | null {
  if (action === 'API_GRANT_REVOKED') return 'grant.revoked';
  if (action === 'DOCUMENT_SIGNED') return 'document.signed';
  if (action === 'documents_INSERT_COMMITTED' || action === 'DOCUMENT_STORED') return 'document.created';
  if (/^(FORMALIZATION|ENTREPRENANT|REGISTRATION_CLAIM)_/.test(action)) return 'formalization.event';
  if (action === 'records_INSERT_COMMITTED' || action === 'records_UPDATE_COMMITTED') return 'dossier.updated';
  return null;
}

/** HTTPS only, standard port, no local, private or link-local destination (prevents requests into internal networks). */
export function webhookUrlError(raw: unknown): string {
  let u: URL;
  try { u = new URL(String(raw ?? '')); } catch { return 'Adresse invalide.'; }
  if (u.protocol !== 'https:') return 'L’adresse doit commencer par https://.';
  if (u.username || u.password) return 'L’adresse ne doit pas contenir d’identifiants.';
  if (u.port && u.port !== '443') return 'Utilise le port HTTPS standard.';
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h.includes('.') || /(^|\.)(localhost|local|internal|lan|home|corp|intranet)$/.test(h)) return 'Adresse interne refusée.';
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':')) return 'Utilise un nom de domaine, pas une adresse IP.';
  if (String(raw).length > 500) return 'Adresse trop longue.';
  return '';
}

/** True for loopback, private, link-local, CGNAT, multicast, reserved and unique-local addresses (IPv4 and IPv6). */
export function isNonPublicIp(ip: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
  }
  const h = ip.toLowerCase();
  if (h === '::' || h === '::1') return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(h);
  if (mapped) return isNonPublicIp(mapped[1]!);
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(h) || h.startsWith('64:ff9b:') || h.startsWith('2001:db8');
}

/** Signed payload: HMAC-SHA256 over "<timestamp>.<body>" with the webhook secret, sent as X-Sankofa-Signature: v1=<hex>. */
export async function signWebhook(secret: string, timestamp: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`)));
  return 'v1=' + [...sig].map(b => b.toString(16).padStart(2, '0')).join('');
}
/** Delay before retry n (1-based): 1 min, 5 min, 30 min, 2 h, 12 h; after 5 failures the delivery stays FAILED. */
export const WEBHOOK_MAX_ATTEMPTS = 5;
export const retryDelayMs = (attempt: number) => [60_000, 300_000, 1_800_000, 7_200_000, 43_200_000][Math.min(Math.max(attempt, 1), 5) - 1]!;
