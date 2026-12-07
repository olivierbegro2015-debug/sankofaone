// F10-06 : compter les demandes de financement partagées (liens du passeport marqués FINANCING).
// Browser-safe and deterministic. SANKOFA ONE only knows that a link was shared, opened, stopped or expired:
// it never knows, and never infers, whether a credit was granted or refused.
import { FINANCE_RECIPIENT_KINDS, passportState, type FinanceRecipientKind } from './businessPassport';

export const FINANCING_REQUESTS_VERSION = 'FIN-REQ-2026-11-15.1';
export const FINANCING_REQUESTS_NOTICE = 'SANKOFA ONE sait seulement si ta demande a été partagée et ouverte. Il ne sait jamais si un crédit est accordé : seul le financeur te répond.';

export type FinancingShare = { recipientKind?: string | null; expiresAt: string; revokedAt: string | null; viewCount: number; country?: string };
export interface FinancingRequestStats { shared: number; active: number; opened: number; stopped: number; expired: number; byKind: { kind: FinanceRecipientKind; count: number }[] }

export function financingRequestStats(rows: FinancingShare[], now = new Date()): FinancingRequestStats {
  const st = rows.map(r => passportState(r, now));
  return {
    shared: rows.length,
    active: st.filter(s => s === 'ACTIVE').length,
    opened: rows.filter(r => r.viewCount > 0).length,
    stopped: st.filter(s => s === 'REVOKED').length,
    expired: st.filter(s => s === 'EXPIRED').length,
    byKind: FINANCE_RECIPIENT_KINDS.map(kind => ({ kind, count: rows.filter(r => r.recipientKind === kind).length })).filter(k => k.count),
  };
}

/** Per-country counts for the back-office (country scope already applied by the caller). */
export function financingByCountry(rows: FinancingShare[], now = new Date()): { country: string; shared: number; opened: number }[] {
  const by = new Map<string, FinancingShare[]>();
  for (const r of rows) { const c = r.country ?? '??'; by.set(c, [...(by.get(c) ?? []), r]); }
  return [...by.entries()].map(([country, list]) => { const s = financingRequestStats(list, now); return { country, shared: s.shared, opened: s.opened }; }).sort((a, b) => b.shared - a.shared || a.country.localeCompare(b.country));
}
