// Brouillons de déclaration de TVA (module pur, versionné). Préparation interne : la déclaration
// officielle se fait sur le portail de l'administration fiscale, après vérification du régime.
import type { LedgerEntry, RecordItem } from './types';

export const TAX_DRAFTS_VERSION = '2026-11-05';
/** Taux normal de TVA validés par pays (Code général des impôts). Pays absents : aucun taux présumé. */
export const VAT_STANDARD_RATE: Record<string, number> = { CI: 0.18 };

const invoiceHT = (r: RecordItem) => Number(r.data['quantity'] ?? 0) * Number(r.data['unitPrice'] ?? 0);

export interface VatDraft { month: string; rate: number | null; invoices: number; base: number; collected: number | null; deductible: number; net: number | null }

/**
 * month : 'AAAA-MM'. Base = factures validées créées ce mois (montants saisis hors taxe).
 * TVA déductible = débits des comptes SYSCOHADA 445 (TVA récupérable) passés ce mois.
 */
export function vatDraft(records: RecordItem[], journal: LedgerEntry[], country: string, month: string): VatDraft {
  const rate = VAT_STANDARD_RATE[country] ?? null;
  const inMonth = (iso: string) => iso.slice(0, 7) === month;
  const invoices = records.filter(r => r.kind === 'invoices' && r.status === 'APPROVED' && inMonth(r.createdAt));
  const base = invoices.reduce((s, r) => s + invoiceHT(r), 0);
  const deductible = journal.filter(e => inMonth(e.date) && e.status !== 'REJECTED')
    .reduce((s, e) => s + e.lines.filter(l => l.account.startsWith('445')).reduce((t, l) => t + l.debit - l.credit, 0), 0);
  const collected = rate === null ? null : Math.round(base * rate);
  return { month, rate, invoices: invoices.length, base, collected, deductible, net: collected === null ? null : collected - deductible };
}

/** Les 6 derniers mois clos, du plus récent au plus ancien. */
export function recentMonths(now = new Date(), count = 6): string[] {
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1 - i, 1)).toISOString().slice(0, 7));
}
