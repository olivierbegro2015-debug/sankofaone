// Passeport entreprise partageable : le dirigeant choisit pour qui, quelles parties et combien de temps.
// Browser-safe, deterministic. The passport only shows trust levels already computed by guidance.ts and,
// once the official proof is recorded, the registration number. It is never a certification or a credit guarantee.
import { activityStatus, trustPassport, type TrustLevel } from './guidance';
import type { DocumentItem, RecordItem } from './types';

export const PASSPORT_VERSION = 'SANKOFA-PASSPORT-2026-11';
export const PASSPORT_SECTIONS = ['company', 'identity', 'seat', 'obligations', 'official'] as const;
export type PassportSection = (typeof PASSPORT_SECTIONS)[number];
export const PASSPORT_SECTION_LABEL: Record<PassportSection, string> = {
  company: 'Existence de l’entreprise', identity: 'Identité du dirigeant', seat: 'Siège et bail', obligations: 'Échéances suivies', official: 'Numéro officiel (RCCM)',
};
export const PASSPORT_DAYS = [7, 30, 90] as const;
export const PASSPORT_NOTICE = 'Passeport préparé par Sankofa One à partir des informations de l’entreprise. Ce n’est ni une certification, ni une garantie de crédit.';

export const FINANCE_RECIPIENT_KINDS = ['BANK', 'MICROFINANCE', 'FUND', 'OTHER'] as const;
export type FinanceRecipientKind = (typeof FINANCE_RECIPIENT_KINDS)[number];
export const FINANCE_RECIPIENT_LABEL: Record<FinanceRecipientKind, string> = { BANK: 'Banque', MICROFINANCE: 'Microfinance', FUND: 'Fonds ou programme d’aide', OTHER: 'Autre financeur' };
export type PassportInput = { recipient?: unknown; days?: unknown; sections?: unknown; purpose?: unknown; recipientKind?: unknown };
/** Validation shared by the form and the engine. */
export function passportError(input: PassportInput): string {
  const recipient = typeof input.recipient === 'string' ? input.recipient.trim() : '';
  if (recipient.length < 2 || recipient.length > 80) return 'Écris pour qui est ce passeport (2 à 80 caractères).';
  if (!PASSPORT_DAYS.includes(Number(input.days) as never)) return 'Choisis une durée : 7, 30 ou 90 jours.';
  const s = Array.isArray(input.sections) ? input.sections : [];
  if (!s.length) return 'Choisis au moins une partie à montrer.';
  if (s.length > PASSPORT_SECTIONS.length || new Set(s).size !== s.length || s.some(x => !PASSPORT_SECTIONS.includes(x as PassportSection))) return 'Partie inconnue.';
  const purpose = input.purpose ?? 'GENERAL';
  if (purpose !== 'GENERAL' && purpose !== 'FINANCING') return 'Type de partage inconnu.';
  if (purpose === 'FINANCING' && !FINANCE_RECIPIENT_KINDS.includes(input.recipientKind as FinanceRecipientKind)) return 'Choisis à qui tu envoies ta demande : banque, microfinance, fonds ou autre.';
  if (purpose === 'GENERAL' && input.recipientKind !== undefined && input.recipientKind !== null) return 'Type de partage inconnu.';
  return '';
}

export type PassportState = 'ACTIVE' | 'EXPIRED' | 'REVOKED';
export function passportState(p: { expiresAt: string; revokedAt: string | null }, now = new Date()): PassportState {
  if (p.revokedAt) return 'REVOKED';
  return Date.parse(p.expiresAt) <= now.getTime() ? 'EXPIRED' : 'ACTIVE';
}

export type PassportView = {
  business: { name: string; country: string; legalForm: string; activity: string; city: string };
  registered: boolean;
  items: { id: PassportSection; label: string; level: TrustLevel }[];
  officialId: string | null;
  officialDate: string | null;
  /** Proof recorded automatically and not yet re-checked by the team. */
  pendingRecheck: boolean;
  version: string;
};
/** What the recipient sees: only the chosen parts; the number appears only after the official proof is recorded. */
export function buildPassport(business: PassportView['business'], records: RecordItem[], documents: DocumentItem[], sections: readonly string[]): PassportView {
  const chosen = new Set(sections);
  const registered = activityStatus(records) === 'REGISTERED';
  const items = trustPassport(records, documents).filter(i => chosen.has(i.id)).map(i => ({ id: i.id as PassportSection, label: i.label, level: i.level }));
  const proof = records.filter(r => r.kind === 'formalizations' && r.status === 'OFFICIAL_PROOF_RECORDED').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const ref = chosen.has('official') && proof ? String(proof.data['officialReference'] ?? '').trim().slice(0, 80) : '';
  const date = ref ? String(proof!.data['officialDate'] ?? '').slice(0, 10) : '';
  return { business, registered, items, officialId: ref || null, officialDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null, pendingRecheck: Boolean(proof && proof.data['proofSpotCheck'] === 'PENDING'), version: PASSPORT_VERSION };
}
