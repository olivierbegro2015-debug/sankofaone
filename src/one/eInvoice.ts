// Electronic invoice preparation (browser-safe, deterministic). Côte d'Ivoire: FNE — facture normalisée
// électronique of the DGI. SANKOFA ONE prepares a file in the DGI API format (FNE-procedureapi, May 2025)
// and checks it is complete; the official number, QR sticker and signature are issued only by the FNE
// platform. Direct sending is disabled until the DGI approves the API interfacing for the company.

export const FNE_SOURCE = {
  name: 'Facture normalisée électronique (FNE)',
  authority: 'Direction générale des impôts (DGI) de Côte d’Ivoire',
  legal: 'Loi de finances 2025 ; CGI art. 384 et 385 ; LPF art. 144 ; arrêté n° 0337/MFB/DGI/DLCD/SDL du 9 mai 2025',
  portal: 'https://www.services.fne.dgi.gouv.ci/fr',
  info: 'https://www.fne.dgi.gouv.ci',
  apiGuide: 'https://www.dgi.gouv.ci/assets/documents/FNE-procedureapi.pdf',
  support: 'support.fne@dgi.gouv.ci',
  verifiedAt: '2026-11-15',
} as const;

/** Invoice fields specific to the FNE format (all optional in a draft, checked by fneReadiness). */
export const FNE_FIELDS = ['fneTemplate', 'fnePaymentMethod', 'fneVatType', 'fneClientNcc', 'fneClientPhone', 'fneClientEmail', 'fnePointOfSale', 'fneEstablishment', 'fneUnit'] as const;

export const FNE_TEMPLATES = {
  B2C: 'Particulier', B2B: 'Entreprise ou professionnel avec un NCC', B2G: 'Administration ou institution publique', B2F: 'Client à l’international',
} as const;
export const FNE_PAYMENT_METHODS = {
  cash: 'Espèces', 'mobile-money': 'Mobile money', card: 'Carte bancaire', check: 'Chèque', transfer: 'Virement bancaire', deferred: 'À terme (crédit)',
} as const;
export const FNE_VAT_TYPES = {
  TVA: 'TVA normale 18 %', TVAB: 'TVA réduite 9 %', TVAC: 'Exonération conventionnelle 0 %', TVAD: 'Exonération légale 0 % (TEE et RME)',
} as const;

export type FneTemplate = keyof typeof FNE_TEMPLATES;
type V = string | number | boolean | undefined | null;
type Data = { client?: V; description?: V; quantity?: V; unitPrice?: V; fneTemplate?: V; fnePaymentMethod?: V; fneVatType?: V; fneClientNcc?: V; fneClientPhone?: V; fneClientEmail?: V; fnePointOfSale?: V; fneEstablishment?: V; fneUnit?: V; [key: string]: V };

/** NCC (numéro de compte contribuable): 7 digits + 1 uppercase letter, no space (DGI notice, Sept. 2026). */
export const isNcc = (v: unknown) => typeof v === 'string' && /^\d{7}[A-Z]$/.test(v);
const isPhone = (v: unknown) => typeof v === 'string' && /^\+?[0-9 ]{8,16}$/.test(v.trim());
const isEmail = (v: unknown) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Server-side check of the FNE fields; returns an error message or null. */
export function fneFieldError(d: Data): string | null {
  if (d.fneTemplate !== undefined && d.fneTemplate !== '' && !(String(d.fneTemplate) in FNE_TEMPLATES)) return 'Type de client FNE invalide.';
  if (d.fnePaymentMethod !== undefined && d.fnePaymentMethod !== '' && !(String(d.fnePaymentMethod) in FNE_PAYMENT_METHODS)) return 'Moyen de paiement FNE invalide.';
  if (d.fneVatType !== undefined && d.fneVatType !== '' && !(String(d.fneVatType) in FNE_VAT_TYPES)) return 'Type de TVA FNE invalide.';
  if (str(d.fneClientNcc) && !isNcc(str(d.fneClientNcc))) return 'NCC du client invalide : 7 chiffres puis une lettre majuscule, sans espace (ex. 1234567A).';
  if (str(d.fneClientPhone) && !isPhone(d.fneClientPhone)) return 'Téléphone du client invalide.';
  if (str(d.fneClientEmail) && !isEmail(d.fneClientEmail)) return 'E-mail du client invalide.';
  for (const k of ['fnePointOfSale', 'fneEstablishment', 'fneUnit'] as const) if (str(d[k]).length > 80) return 'Texte trop long (80 caractères maximum).';
  return null;
}

export type FneCheck = { key: string; label: string; ok: boolean };

/** What is still missing before the invoice can be issued on the FNE platform. */
export function fneReadiness(d: Data): { ready: boolean; checks: FneCheck[] } {
  const template = String(d.fneTemplate ?? '');
  const checks: FneCheck[] = [
    { key: 'client', label: 'Nom du client', ok: !!str(d.client) },
    { key: 'description', label: 'Description de la prestation', ok: !!str(d.description) },
    { key: 'amount', label: 'Quantité et prix unitaire hors taxes', ok: Number(d.quantity) > 0 && Number(d.unitPrice) > 0 },
    { key: 'fneTemplate', label: 'Type de client', ok: template in FNE_TEMPLATES },
    { key: 'fnePaymentMethod', label: 'Moyen de paiement', ok: String(d.fnePaymentMethod ?? '') in FNE_PAYMENT_METHODS },
    { key: 'fneVatType', label: 'Type de TVA', ok: String(d.fneVatType ?? '') in FNE_VAT_TYPES },
    { key: 'fnePointOfSale', label: 'Point de vente', ok: !!str(d.fnePointOfSale) },
    { key: 'fneEstablishment', label: 'Établissement', ok: !!str(d.fneEstablishment) },
  ];
  if (template === 'B2B') checks.push({ key: 'fneClientNcc', label: 'NCC du client (obligatoire en B2B)', ok: isNcc(str(d.fneClientNcc)) });
  return { ready: checks.every(c => c.ok), checks };
}

/** Request body of POST /external/invoices/sign (DGI FNE API, sale invoice, one line). */
export function toFnePayload(d: Data, ref: string) {
  const template = String(d.fneTemplate ?? 'B2C') as FneTemplate;
  return {
    invoiceType: 'sale',
    paymentMethod: String(d.fnePaymentMethod ?? ''),
    template,
    isRne: false,
    clientNcc: template === 'B2B' ? str(d.fneClientNcc) : undefined,
    clientCompanyName: str(d.client),
    clientPhone: str(d.fneClientPhone) || undefined,
    clientEmail: str(d.fneClientEmail) || undefined,
    pointOfSale: str(d.fnePointOfSale),
    establishment: str(d.fneEstablishment),
    commercialMessage: '',
    foreignCurrency: '',
    foreignCurrencyRate: 0,
    items: [{
      taxes: [String(d.fneVatType ?? '')],
      customTaxes: [],
      reference: ref,
      description: str(d.description),
      quantity: Number(d.quantity),
      amount: Number(d.unitPrice),
      discount: 0,
      measurementUnit: str(d.fneUnit) || undefined,
    }],
    customTaxes: [],
    discount: 0,
  };
}

/** Countries whose official e-invoicing system SANKOFA ONE prepares for (only verified ones). */
export const fneSupported = (country: string) => country === 'CI';

/** DGI FNE test platform (published by the DGI); it only answers in plain HTTP, so test keys only. */
export const FNE_TEST_URLS = ['https://54.247.95.108/ws', 'http://54.247.95.108/ws'];

/** Address of a company's FNE API, as shown in its own FNE space: HTTPS on a DGI host only (no other destination). */
export function fneApiUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 200) return null;
  let u: URL; try { u = new URL(raw.trim()); } catch { return null; }
  const host = u.hostname.toLowerCase();
  // Official public test platform of the DGI (FNE-procedureapi, May 2025): exact address only.
  if (FNE_TEST_URLS.includes(`${u.protocol}//${host}${u.pathname.replace(/\/+$/, '')}`) && !u.username && !u.password && !u.port && !u.search) return `${u.protocol}//${host}${u.pathname.replace(/\/+$/, '')}`;
  if (u.protocol !== 'https:' || u.username || u.password || u.port || !(host === 'dgi.gouv.ci' || host.endsWith('.dgi.gouv.ci'))) return null;
  return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
}

/** Keeps only what the FNE platform issued (official reference and QR verification link); never invents one. */
export function parseFneResponse(body: unknown): { reference: string; verificationUrl: string | null; warning: string | null } | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const reference = typeof b['reference'] === 'string' ? b['reference'].trim().slice(0, 80) : '';
  if (!reference) return null;
  const token = typeof b['token'] === 'string' ? b['token'].trim() : '';
  let verificationUrl: string | null = null;
  try { if (token && new URL(token).protocol === 'https:') verificationUrl = token.slice(0, 500); } catch { /* not a link */ }
  const warning = b['warning'] === true ? 'Stock de stickers bas sur la plateforme FNE.' : null;
  return { reference, verificationUrl, warning };
}
