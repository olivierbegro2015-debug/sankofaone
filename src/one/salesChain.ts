// Chaîne devis → facture → carnet (cahier du 17 déc. 2026, FAC-02) — browser-safe, pure rules.
// A quote is an `invoices` record marked docType QUOTE: it stays a draft, takes no invoice number and is never counted
// as a sale. Accepting it creates one invoice, once. An issued invoice enters the carnet as one sale, once
// (reference inv-<invoice id>), so the same money is never written twice.
import { FNE_FIELDS } from './eInvoice';
import { activeOps, carnetState, type CarnetOp } from './carnet';
import { isCalendarDate as isDate } from './businessDay';

export const QUOTE = 'QUOTE';
/** Fields the client may send for an invoice or a quote; everything else is set by the server. */
export const INVOICE_CLIENT_FIELDS: readonly string[] = ['client', 'description', 'quantity', 'unitPrice', 'currency', 'creditFor', 'docType', 'validUntil', ...FNE_FIELDS];

type Data = Record<string, unknown>;
export const isQuote = (data: Data | null | undefined) => data?.['docType'] === QUOTE;
export const quoteConverted = (data: Data | null | undefined) => typeof data?.['convertedTo'] === 'string' && data['convertedTo'] !== '';
/** After its last day of validity the quote is shown as expired; the owner still decides whether to honour it. */
export const quoteExpired = (data: Data | null | undefined, today: string) => isDate(data?.['validUntil']) && (data?.['validUntil'] as string) < today;

/** DEV-20261223-A1B2C3: dated, not sequential — the invoice numbering is never used by a quote. */
export function quoteReference(id: string, isoDate: string): string {
  return `DEV-${isoDate.slice(0, 10).replace(/-/g, '')}-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

/** Shape of the quote fields, on creation (no previous) and on edit. */
export function quoteFieldError(next: Data, previous?: Data): string | null {
  const type = next['docType'];
  if (type !== undefined && type !== QUOTE) return 'Type de document invalide.';
  if (previous && isQuote(previous) !== isQuote(next)) return 'Un devis ne devient pas une facture en le modifiant : utilise « Transformer en facture ».';
  if (isQuote(next) && next['creditFor'] !== undefined) return 'Un devis ne peut pas être un avoir.';
  const until = next['validUntil'];
  if (until !== undefined && until !== '') {
    if (!isQuote(next)) return 'La date de validité ne concerne que les devis.';
    if (!isDate(until)) return 'Date de validité invalide.';
  }
  return null;
}

/** Message, or null when this record can become an invoice. A second conversion is always refused. */
export function convertError(record: { status: string; data: Data }): string | null {
  if (!isQuote(record.data)) return 'Seul un devis peut être transformé en facture.';
  if (quoteConverted(record.data)) return `Ce devis est déjà transformé en facture${record.data['convertedReference'] ? ` ${String(record.data['convertedReference'])}` : ''}.`;
  if (record.status !== 'DRAFT') return 'Ce devis ne peut plus être transformé.';
  return null;
}

// ---- Facture → carnet ----
const PREFIX = 'inv-';
export const carnetRefPrefix = (invoiceId: string) => `${PREFIX}${invoiceId}`;
type OpRef = Pick<CarnetOp, 'id' | 'clientRef' | 'kind' | 'cancelsId'>;
const invoiceIdOf = (clientRef: string) => /^inv-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(-\d)?$/i.exec(clientRef)?.[1]?.toLowerCase() ?? null;

/** Sales of the carnet created from this invoice, with the one that still counts (not cancelled), if any. */
export function invoiceCarnetLink(ops: readonly OpRef[], invoiceId: string) {
  const cancelled = new Set(ops.filter(o => o.kind === 'CANCEL' && o.cancelsId).map(o => o.cancelsId as string));
  const mine = ops.filter(o => o.kind === 'SALE' && invoiceIdOf(o.clientRef) === invoiceId.toLowerCase());
  const active = mine.find(o => !cancelled.has(o.id)) ?? null;
  // After a cancellation the invoice may be written again, under the next reference.
  return { active, attempts: mine.length, nextRef: mine.length === 0 ? carnetRefPrefix(invoiceId) : `${carnetRefPrefix(invoiceId)}-${mine.length + 1}` };
}
export const MAX_CARNET_ATTEMPTS = 8;

/** Invoices already in the carnet (active sale): they must not be counted a second time as money expected. */
export function linkedInvoiceIds(ops: readonly OpRef[]): string[] {
  const cancelled = new Set(ops.filter(o => o.kind === 'CANCEL' && o.cancelsId).map(o => o.cancelsId as string));
  return [...new Set(ops.filter(o => o.kind === 'SALE' && !cancelled.has(o.id)).map(o => invoiceIdOf(o.clientRef)).filter((x): x is string => x !== null))];
}

/** Avoirs émis après l’écriture : `net` = montant actuel de chaque facture avoirs déduits ; la vente du carnet
 *  garde son montant d’origine, la différence n’est simplement plus due. */
export function creditReductions(ops: readonly CarnetOp[], net: ReadonlyMap<string, number>): Map<string, number> {
  return new Map(activeOps(ops).flatMap(o => {
    const id = o.kind === 'SALE' ? invoiceIdOf(o.clientRef) : null;
    const now = id ? net.get(id) : undefined;
    return now !== undefined && o.amount > now ? [[o.id, o.amount - Math.max(0, now)] as const] : [];
  }));
}

/** For each invoice written in the carnet, what the carnet says is still owed on it (0 once fully paid). */
export function invoiceCarnetDue(ops: readonly CarnetOp[], reductions?: ReadonlyMap<string, number>): Map<string, number> {
  const due = new Map(carnetState(ops, reductions).receivables.flatMap(r => r.sales.map(s => [s.saleId, s.due] as const)));
  return new Map(activeOps(ops).flatMap(o => {
    const id = o.kind === 'SALE' ? invoiceIdOf(o.clientRef) : null;
    return id ? [[id, Math.max(0, due.get(o.id) ?? 0)] as const] : [];
  }));
}

/** Message, or null when this invoice can be written in the carnet for `net` (amount minus its credit notes). */
export function invoiceCarnetError(record: { status: string; data: Data }, net: number, link: { active: unknown; attempts: number }): string | null {
  if (isQuote(record.data)) return 'Un devis n’entre pas dans le carnet : transforme-le d’abord en facture.';
  if (typeof record.data['creditFor'] === 'string') return 'Un avoir n’entre pas dans le carnet comme une vente.';
  if (record.status !== 'APPROVED' && record.status !== 'PAID') return 'Seule une facture validée entre dans le carnet.';
  if (link.active) return 'Cette facture est déjà dans le carnet.';
  if (link.attempts >= MAX_CARNET_ATTEMPTS) return 'Cette facture a été annulée trop de fois dans le carnet. Écris la vente directement dans le carnet.';
  if (!Number.isSafeInteger(net) || net <= 0) return 'Cette facture est entièrement annulée par un avoir : rien à écrire dans le carnet.';
  return null;
}
