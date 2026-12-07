// F03 PASSPORT PLUS — passeport entreprise partageable : le dirigeant choisit pour qui, pourquoi, quelles parties et
// combien de temps. Browser-safe, deterministic. Each piece of information carries its proof level (déclaré, document
// joint, revu par Legalis Africa, vérifié par une source externe, officiel), its source and its date; identifiers stay
// hidden unless chosen. It is never a certification, an administrative attestation or a credit score.
import { activityStatus, trustPassport, type TrustLevel } from './guidance';
import { DOC_STATUS_LABEL, documentStatus, officialDocumentIds, type DocStatus } from './documentStatus';
import type { DocumentItem, RecordItem } from './types';

export const PASSPORT_VERSION = 'SANKOFA-PASSPORT-PLUS-2026-11-15';
export const PASSPORT_SECTIONS = ['company', 'identity', 'seat', 'obligations', 'official', 'activity', 'documents', 'history'] as const;
export type PassportSection = (typeof PASSPORT_SECTIONS)[number];
export const PASSPORT_SECTION_LABEL: Record<PassportSection, string> = {
  company: 'Existence de l’entreprise', identity: 'Identité du dirigeant', seat: 'Siège et bail', obligations: 'Échéances suivies', official: 'Numéro officiel (RCCM)',
  activity: 'Ce que fait l’entreprise', documents: 'Mes documents (nombre seulement)', history: 'Étapes du dossier',
};
export const PASSPORT_DAYS = [7, 30, 90] as const;
export const PASSPORT_NOTICE = 'Passeport préparé par SANKOFA ONE à partir des informations de l’entreprise. Ce n’est ni une certification, ni une attestation de l’administration, ni une note de crédit.';

/** Why the owner shares (finalité). FINANCING is reserved to financing requests. */
export const PASSPORT_REASONS = ['CLIENT', 'SUPPLIER', 'PARTNER', 'LANDLORD', 'TENDER', 'OTHER'] as const;
export type PassportReason = (typeof PASSPORT_REASONS)[number] | 'FINANCING';
export const REASON_LABEL: Record<PassportReason, string> = {
  CLIENT: 'Pour un client', SUPPLIER: 'Pour un fournisseur', PARTNER: 'Pour un partenaire', LANDLORD: 'Pour un bailleur', TENDER: 'Pour un appel d’offres', OTHER: 'Autre raison', FINANCING: 'Demande de financement',
};

export const FINANCE_RECIPIENT_KINDS = ['BANK', 'MICROFINANCE', 'FUND', 'OTHER'] as const;
export type FinanceRecipientKind = (typeof FINANCE_RECIPIENT_KINDS)[number];
export const FINANCE_RECIPIENT_LABEL: Record<FinanceRecipientKind, string> = { BANK: 'Banque', MICROFINANCE: 'Microfinance', FUND: 'Fonds ou programme d’aide', OTHER: 'Autre financeur' };
export type PassportInput = { recipient?: unknown; days?: unknown; sections?: unknown; purpose?: unknown; recipientKind?: unknown; reason?: unknown };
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
  if (purpose === 'FINANCING' && input.reason !== undefined && input.reason !== 'FINANCING') return 'Type de partage inconnu.';
  if (purpose === 'GENERAL' && input.recipientKind !== undefined && input.recipientKind !== null) return 'Type de partage inconnu.';
  if (purpose === 'GENERAL' && !PASSPORT_REASONS.includes(input.reason as never)) return 'Dis pourquoi tu partages ton passeport.';
  return '';
}
/** Reason stored with a new link. */
export const passportReason = (input: PassportInput): PassportReason => input.purpose === 'FINANCING' ? 'FINANCING' : input.reason as PassportReason;

export type PassportState = 'ACTIVE' | 'EXPIRED' | 'REVOKED';
export function passportState(p: { expiresAt: string; revokedAt: string | null }, now = new Date()): PassportState {
  if (p.revokedAt) return 'REVOKED';
  return Date.parse(p.expiresAt) <= now.getTime() ? 'EXPIRED' : 'ACTIVE';
}

/** Proof level of each piece of information (F03-02). EXTERNAL needs a connected external source: none is connected yet,
 *  so it is never produced today. */
export type ProofLevel = 'MISSING' | 'DECLARED' | 'ATTACHED' | 'REVIEWED' | 'EXTERNAL' | 'OFFICIAL';
export const PROOF_LABEL: Record<ProofLevel, string> = {
  MISSING: 'Non renseigné', DECLARED: 'Déclaré par le dirigeant', ATTACHED: 'Document joint', REVIEWED: 'Revu par Legalis Africa', EXTERNAL: 'Vérifié par une source externe', OFFICIAL: 'Officiel',
};
const PROOF_OF: Record<TrustLevel, ProofLevel> = { MISSING: 'MISSING', DECLARED: 'DECLARED', DOCUMENTED: 'ATTACHED', VERIFIED: 'REVIEWED', OFFICIAL: 'OFFICIAL' };
const SOURCE_OF: Record<ProofLevel, string> = {
  MISSING: 'Aucune information', DECLARED: 'Déclaration du dirigeant', ATTACHED: 'Pièce déposée sur SANKOFA ONE', REVIEWED: 'Contrôle de l’équipe Legalis Africa',
  EXTERNAL: 'Source externe', OFFICIAL: 'Preuve officielle enregistrée (document de l’administration)',
};
/** An information older than this is flagged « à mettre à jour » (F03 contrôle de fraîcheur). Official items never expire here. */
export const FRESH_DAYS: Record<'identity' | 'company' | 'seat' | 'obligations', number> = { identity: 365, company: 365, seat: 365, obligations: 90 };

export type PassportItem = { id: PassportSection; label: string; level: TrustLevel; proof: ProofLevel; source: string; asOf: string | null; stale: boolean };
export type PassportView = {
  business: { name: string; country: string; legalForm: string; activity: string; city: string };
  registered: boolean;
  items: PassportItem[];
  officialId: string | null;
  officialDate: string | null;
  /** Proof recorded automatically and not yet re-checked by the team. */
  pendingRecheck: boolean;
  /** Counts per legal status, never file names (only if « documents » is chosen). */
  documents: { status: DocStatus; label: string; count: number }[] | null;
  /** Dated steps of the creation dossier (only if « history » is chosen). */
  history: { date: string; label: string }[] | null;
  version: string;
};

const STEP_LABEL: Record<string, string> = {
  DRAFT: 'Dossier en préparation', IN_REVIEW: 'Dossier envoyé à l’équipe', APPROVED: 'Dossier validé par l’équipe', PREPARED: 'Dossier prêt pour le dépôt',
  DEPOSIT_REPORTED: 'Dossier déposé auprès de l’administration', OFFICIAL_PROOF_RECORDED: 'Preuve officielle enregistrée',
};
const day = (iso: string | undefined | null) => iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null;
const latest = (xs: (string | null | undefined)[]) => xs.filter((x): x is string => Boolean(day(x))).sort().pop() ?? null;

/** What the recipient sees: only the chosen parts; the number appears only after the official proof is recorded.
 *  `legacy` links (created before PASSPORT PLUS) keep showing the activity line they always showed. */
export function buildPassport(business: PassportView['business'], records: RecordItem[], documents: DocumentItem[], sections: readonly string[], opts: { legacy?: boolean; now?: Date } = {}): PassportView {
  const chosen = new Set(sections);
  const now = opts.now ?? new Date();
  const registered = activityStatus(records) === 'REGISTERED';
  const form = records.filter(r => r.kind === 'formalizations').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const proof = records.filter(r => r.kind === 'formalizations' && r.status === 'OFFICIAL_PROOF_RECORDED').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const officialDay = proof ? day(String(proof.data['officialDate'] ?? '')) : null;
  const idDoc = latest(documents.filter(d => d.category === 'Identité').map(d => d.createdAt));
  const leaseDoc = latest(documents.filter(d => /bail|lease|plan de localisation/i.test(d.name)).map(d => d.createdAt));
  const oblig = latest(records.filter(r => r.kind === 'obligations').map(r => r.updatedAt));
  const asOfFor = (id: string, p: ProofLevel): string | null => {
    if (p === 'MISSING') return null;
    if (id === 'company') return day(p === 'OFFICIAL' ? officialDay ?? proof?.updatedAt : form?.updatedAt);
    if (id === 'identity') return day(p === 'DECLARED' ? form?.updatedAt : p === 'REVIEWED' ? latest([idDoc, form?.updatedAt]) : idDoc);
    if (id === 'seat') return day(p === 'DECLARED' ? form?.updatedAt : p === 'REVIEWED' ? latest([leaseDoc, form?.updatedAt]) : leaseDoc);
    return day(oblig);
  };
  const items = trustPassport(records, documents).filter(i => chosen.has(i.id)).map(i => {
    const p = PROOF_OF[i.level], asOf = asOfFor(i.id, p);
    const limit = FRESH_DAYS[i.id as keyof typeof FRESH_DAYS] ?? 365;
    const stale = Boolean(asOf && p !== 'OFFICIAL' && p !== 'MISSING' && now.getTime() - Date.parse(`${asOf}T00:00:00Z`) > limit * 86_400_000);
    return { id: i.id as PassportSection, label: i.label, level: i.level, proof: p, source: i.id === 'obligations' && p !== 'MISSING' ? 'Échéances suivies dans SANKOFA ONE' : SOURCE_OF[p], asOf, stale };
  });
  const ref = chosen.has('official') && proof ? String(proof.data['officialReference'] ?? '').trim().slice(0, 80) : '';
  let docs: PassportView['documents'] = null;
  if (chosen.has('documents')) {
    const official = officialDocumentIds(records), counts = new Map<DocStatus, number>();
    for (const d of documents) { const s = documentStatus(d, official); counts.set(s, (counts.get(s) ?? 0) + 1); }
    docs = (Object.keys(DOC_STATUS_LABEL) as DocStatus[]).filter(s => counts.has(s)).map(s => ({ status: s, label: DOC_STATUS_LABEL[s], count: counts.get(s)! }));
  }
  let history: PassportView['history'] = null;
  if (chosen.has('history')) {
    history = [];
    if (form && day(form.createdAt)) history.push({ date: day(form.createdAt)!, label: 'Dossier de création ouvert' });
    if (form && form.status !== 'DRAFT' && form.status !== 'OFFICIAL_PROOF_RECORDED' && day(form.updatedAt)) history.push({ date: day(form.updatedAt)!, label: STEP_LABEL[form.status] ?? 'Dossier en cours' });
    if (proof) history.push({ date: officialDay ?? day(proof.updatedAt)!, label: STEP_LABEL['OFFICIAL_PROOF_RECORDED']! });
    history.sort((a, b) => a.date.localeCompare(b.date));
  }
  const showActivity = chosen.has('activity') || Boolean(opts.legacy);
  return {
    business: { ...business, activity: showActivity ? business.activity : '' },
    registered, items, officialId: ref || null, officialDate: ref ? officialDay : null,
    pendingRecheck: Boolean(proof && proof.data['proofSpotCheck'] === 'PENDING'), documents: docs, history, version: PASSPORT_VERSION,
  };
}

/** Canonical text of what was shared (sorted keys): the page, the PDF and the fingerprint all come from it. */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v as object).sort().map(k => `${JSON.stringify(k)}:${canonicalJson((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}
export type PassportManifest = { version: string; recipient: string; reason: PassportReason | null; expiresAt: string; passport: PassportView };
export const manifestOf = (m: PassportManifest) => canonicalJson(m);
export const PASSPORT_EXPORT_WARNINGS = [
  'Ce dossier reprend exactement ce que l’entreprise a choisi de montrer, à la date indiquée.',
  'Chaque information porte son niveau de preuve : seul « Officiel » vient d’un document de l’administration.',
  'L’empreinte SHA-256 permet de vérifier que ce dossier n’a pas été modifié ; elle n’est pas une signature ni une certification.',
] as const;
