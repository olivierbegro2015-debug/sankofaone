// Inclusion lot C: private activity book of an OHADA entreprenant (AUDCG art. 31-32), separate from the
// SYSCOHADA journal. Browser-safe, deterministic. Preparatory only: no access, price, threshold or compliance claim.
import { COUNTRIES } from './countries';
import { sha256Hex } from './hash';
import { activePlan, type PayRow } from './payments';

export const ACTIVITY_BOOK_VERSION = 'ACT-BOOK-AUDCG-31-32-2026-11-24';
export const ACTIVITY_BOOK_SOURCE = 'AUDCG OHADA du 15 décembre 2010, art. 31 et 32 (page originale lue le 24/11/2026)';
/** Article 31: kept five years at least. Not a universal archiving policy for other data. */
export const MIN_RETENTION_YEARS = 5;
/** Open to paid TPE/PME subscribers (Olivier, 24/11/2026); the engine checks the subscription. */
export const ACTIVITY_BOOK_ENABLED = true as const;

/** Paid subscribers only (TPE or PME, confirmed payment within the period; Olivier, 24/11/2026). Admins handled by the engine. */
export const bookAccess = (payments: readonly PayRow[], now = Date.now()) => activePlan(payments, now) !== null;

export type Nature = 'RESOURCE' | 'USE';
export type Payment = 'CASH' | 'OTHER';
export type CashEntry = {
  id: string; operationDate: string; recordedAt: string; nature: Nature; counterpart: string;
  amount: number; currency: string; payment: Payment; label: string; evidenceDocumentId?: string;
  author: string; correctsId?: string;
};
export type PurchaseLine = { id: string; date: string; seller: string; amount: number; currency: string; payment: Payment; evidenceReference: string };

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const bookOffered = (country: string) => Boolean(COUNTRIES.find(c => c.code === country)?.ohada);
const currencyOf = (country: string) => COUNTRIES.find(c => c.code === country)?.currency;

/** Article 32 applies only to these declared activities; never by default. */
export type ActivityKind = 'GOODS' | 'LODGING' | 'SERVICES' | 'CRAFT' | 'AGRICULTURE' | 'UNKNOWN';
export const purchaseRegisterRequired = (kind: ActivityKind) => kind === 'GOODS' || kind === 'LODGING';

export function entryError(e: CashEntry, country: string, today: string): string | null {
  if (!bookOffered(country)) return 'Ce livre suit l’Acte uniforme OHADA : il n’est pas proposé dans ce pays.';
  if (!isDate(e.operationDate) || e.operationDate > today) return 'Date de l’opération invalide.';
  if (!['RESOURCE', 'USE'].includes(e.nature)) return 'Indique une recette ou une dépense.';
  if (!['CASH', 'OTHER'].includes(e.payment)) return 'Indique si le règlement est en espèces ou autrement.';
  if (!Number.isSafeInteger(e.amount) || e.amount === 0 || (!e.correctsId && e.amount < 0)) return 'Montant invalide.';
  if (e.currency !== currencyOf(country)) return 'Le montant est enregistré dans la monnaie nationale.';
  if (e.counterpart.trim().length < 2) return e.nature === 'RESOURCE' ? 'Indique l’origine de la recette.' : 'Indique la destination de la dépense.';
  if (e.label.trim().length < 2) return 'Ajoute un libellé.';
  return null;
}

/** Chronological order (operation date, then recording time): article 31. */
export const chronological = (entries: CashEntry[]) => [...entries].sort((a, b) => a.operationDate.localeCompare(b.operationDate) || a.recordedAt.localeCompare(b.recordedAt) || a.id.localeCompare(b.id));

/** Totals of money received and spent, cash kept apart. This is cash flow, not margin or profit. */
export function totals(entries: CashEntry[]) {
  const t = { resourcesCash: 0, resourcesOther: 0, uses: 0, net: 0 };
  for (const e of entries) {
    if (e.nature === 'RESOURCE') { if (e.payment === 'CASH') t.resourcesCash += e.amount; else t.resourcesOther += e.amount; }
    else t.uses += e.amount;
  }
  t.net = t.resourcesCash + t.resourcesOther - t.uses;
  return t;
}

/** Same totals restricted to one month (YYYY-MM) of operation date; corrections count in the month they oppose. */
export function monthTotals(entries: CashEntry[], month: string) {
  const byId = new Map(entries.map(e => [e.id, e]));
  return totals(entries.filter(e => (e.correctsId ? byId.get(e.correctsId)?.operationDate ?? e.operationDate : e.operationDate).startsWith(month)));
}

/** A closed entry is never edited: a correction is a new entry opposing it exactly, once. */
export function correctionFor(original: CashEntry, id: string, recordedAt: string, author: string, existing: CashEntry[]): CashEntry {
  if (original.correctsId) throw new Error('Une correction ne se corrige pas : enregistre une nouvelle opération.');
  if (existing.some(e => e.correctsId === original.id)) throw new Error('Cette opération est déjà corrigée.');
  return { ...original, id, recordedAt, author, amount: -original.amount, label: `Correction de : ${original.label}`.slice(0, 200), correctsId: original.id };
}

/** Hash chain over the chronological book: any later change of a past line is detectable in an export. */
export async function integrityChain(entries: CashEntry[]) {
  let previous = '0'.repeat(64);
  const links: { id: string; hash: string }[] = [];
  for (const e of chronological(entries)) {
    const { evidenceDocumentId, correctsId, ...rest } = e;
    previous = await sha256Hex(JSON.stringify([ACTIVITY_BOOK_VERSION, previous, rest, evidenceDocumentId ?? null, correctsId ?? null]));
    links.push({ id: e.id, hash: previous });
  }
  return { head: previous, links };
}

/** Annual purchase register (art. 32): detail per purchase, payment mode and evidence reference. */
export function purchaseRegister(lines: PurchaseLine[], year: number) {
  const rows = lines.filter(l => l.date.startsWith(`${year}-`)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const missing = rows.filter(l => l.evidenceReference.trim().length === 0).map(l => l.id);
  return { year, rows, total: rows.reduce((s, l) => s + l.amount, 0), missingEvidence: missing };
}

/** An export carries its period, country, version and integrity head; it never states legal compliance. */
export async function exportBook(entries: CashEntry[], country: string, from: string, to: string) {
  const rows = chronological(entries.filter(e => e.operationDate >= from && e.operationDate <= to));
  const chain = await integrityChain(rows);
  return { country, from, to, version: ACTIVITY_BOOK_VERSION, source: ACTIVITY_BOOK_SOURCE, rows, totals: totals(rows), integrity: chain.head, notice: 'Livre préparé avec SANKOFA ONE. Ce n’est ni une comptabilité SYSCOHADA ni une attestation de conformité.' };
}