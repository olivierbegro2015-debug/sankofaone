/**
 * Browser-safe rules for the « Documents de formalisation » back-office tab (V6.0 lot P1).
 * A document belongs to a dossier only through a recorded link (record_documents): generation in the same
 * request, a document id stored in a dossier field, or the append-only audit chain. Never from a file name.
 */
import type { DocumentItem } from './types';

export type LinkRole = 'GENERATED' | 'CLIENT_PIECE' | 'DEPOSIT_PROOF' | 'OFFICIAL_PROOF';
export type LinkSource = 'GENERATION' | 'RECORD_FIELD' | 'AUDIT_BACKFILL';
export interface DossierLink { documentId: string; role: LinkRole; source: LinkSource; field: string; createdAt: string }

/** Audit actions that mark a document produced for the dossier being submitted. */
export const GENERATION_ACTIONS = ['FORMALIZATION_DOSSIER_GENERATED', 'CEPICI_DRAFT_GENERATED', 'LIBRARY_DRAFT_GENERATED', 'NATIONAL_DRAFT_GENERATED', 'ENTREPRENANT_SUMMARY_GENERATED'] as const;
export const isGenerationAction = (action: string) => (GENERATION_ACTIONS as readonly string[]).includes(action);

/** Every state, drafts included: the tab is an inventory, not the review queue. */
export const DOSSIER_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'] as const;
export const DOC_PAGE_SIZE = 20;

export const FIELD_LABELS: Record<string, string> = {
  identityDocumentId: 'Pièce d’identité', idDocumentId: 'Pièce d’identité', seatDocumentId: 'Justificatif du siège',
  constitutionDocumentId: 'Acte ou projet constitutif', utilityBillDocumentId: 'Facture d’eau ou d’électricité', lessorIdDocumentId: 'Pièce du bailleur',
  seatPlanDocumentId: 'Plan de localisation (PDF)', seatPlanWordDocumentId: 'Plan de localisation (Word)', marriageDocumentId: 'Acte de mariage',
  authorizationDocumentId: 'Autorisation d’exercer', claimDocumentId: 'Certificat déclaré', mandateDocumentId: 'Mandat', receiptDocumentId: 'Accusé de réception',
  depositDocumentId: 'Récépissé de dépôt', officialDocumentId: 'Preuve officielle',
};
export const fieldLabel = (field: string) => FIELD_LABELS[field] ?? field.replace(/DocumentId$/, '');
export const SOURCE_LABELS: Record<LinkSource, string> = { GENERATION: 'produit à l’envoi du dossier', RECORD_FIELD: 'rattaché dans le dossier', AUDIT_BACKFILL: 'retrouvé dans le journal' };

export interface DocQuery { page: number; status: string | null; country: string | null; search: string }
/** Normalises untrusted list filters (server side). */
export function parseDocQuery(input: unknown): DocQuery {
  const o = (input && typeof input === 'object' ? input : {}) as { page?: unknown; status?: unknown; country?: unknown; search?: unknown };
  const page = Math.min(10_000, Math.max(1, Math.floor(Number(o.page)) || 1));
  const status = typeof o.status === 'string' && (DOSSIER_STATUSES as readonly string[]).includes(o.status) ? o.status : null;
  const country = typeof o.country === 'string' && /^[A-Z]{2}$/.test(o.country) ? o.country : null;
  const search = typeof o.search === 'string' ? o.search.trim().slice(0, 80) : '';
  return { page, status, country, search };
}
/** Search text safe inside a PostgREST ilike / or() filter: no wildcards, separators or quotes. */
export const ilikeTerm = (s: string) => s.replace(/[%_*,()"'\\:]/g, ' ').replace(/\s+/g, ' ').trim();
/** « SNK-AB12CD » (or « ab12cd ») → id range of the dossiers whose id starts with those 6 hex characters. */
export function referenceRange(search: string): [string, string] | null {
  const m = /^(?:SNK-?)?([0-9a-f]{6})$/i.exec(search.trim());
  if (!m) return null;
  const p = m[1]!.toLowerCase();
  return [`${p}00-0000-0000-0000-000000000000`, `${p}ff-ffff-ffff-ffff-ffffffffffff`];
}
export const pageRange = (page: number, size = DOC_PAGE_SIZE): [number, number] => [(page - 1) * size, page * size - 1];

export interface LinkedDocument { doc: DocumentItem; fields: string[]; sources: LinkSource[]; current: boolean }
export interface DossierGroups { generated: LinkedDocument[]; clientPieces: LinkedDocument[]; proofs: LinkedDocument[]; previous: LinkedDocument[] }

/**
 * Groups the linked documents of one dossier. A piece is current while the dossier field still points to it;
 * a generated document is current unless a newer generated document carries the same name (re-submission).
 * Superseded documents are kept and listed separately, never hidden or deleted.
 */
export function groupDossierDocuments(links: DossierLink[], documents: DocumentItem[], data: Record<string, unknown>): DossierGroups {
  const byId = new Map(documents.map(d => [d.id, d]));
  const merged = new Map<string, { role: LinkRole; doc: DocumentItem; fields: string[]; sources: LinkSource[]; fieldCurrent: boolean; anyField: boolean }>();
  const rank: Record<LinkRole, number> = { OFFICIAL_PROOF: 3, DEPOSIT_PROOF: 2, CLIENT_PIECE: 1, GENERATED: 0 };
  for (const l of links) {
    const doc = byId.get(l.documentId);
    if (!doc) continue;
    const role = l.role;
    const key = `${role === 'GENERATED' ? 'G' : role === 'CLIENT_PIECE' ? 'C' : 'P'}:${doc.id}`;
    const m = merged.get(key) ?? { role, doc, fields: [], sources: [], fieldCurrent: false, anyField: false };
    if (rank[role] > rank[m.role]) m.role = role;
    if (l.field && !m.fields.includes(l.field)) m.fields.push(l.field);
    if (!m.sources.includes(l.source)) m.sources.push(l.source);
    if (l.field) { m.anyField = true; if (data[l.field] === doc.id) m.fieldCurrent = true; }
    merged.set(key, m);
  }
  const generatedAll = [...merged.values()].filter(m => m.role === 'GENERATED');
  const newestByName = new Map<string, string>();
  for (const m of generatedAll) { const best = newestByName.get(m.doc.name); const b = best ? byId.get(best)! : null; if (!b || m.doc.createdAt > b.createdAt) newestByName.set(m.doc.name, m.doc.id); }
  const out: DossierGroups = { generated: [], clientPieces: [], proofs: [], previous: [] };
  for (const m of merged.values()) {
    const current = m.role === 'GENERATED' ? (m.anyField ? m.fieldCurrent : newestByName.get(m.doc.name) === m.doc.id) : m.fieldCurrent;
    const item: LinkedDocument = { doc: m.doc, fields: m.fields, sources: m.sources, current };
    if (!current) out.previous.push(item);
    else if (m.role === 'GENERATED') out.generated.push(item);
    else if (m.role === 'CLIENT_PIECE') out.clientPieces.push(item);
    else out.proofs.push(item);
  }
  const newest = (a: LinkedDocument, b: LinkedDocument) => b.doc.createdAt.localeCompare(a.doc.createdAt) || a.doc.name.localeCompare(b.doc.name);
  for (const list of Object.values(out)) list.sort(newest);
  return out;
}

/** Short counts for the list view. */
export function linkCounts(links: Pick<DossierLink, 'documentId' | 'role'>[]) {
  const seen = (role: LinkRole[]) => new Set(links.filter(l => role.includes(l.role)).map(l => l.documentId)).size;
  return { generated: seen(['GENERATED']), pieces: seen(['CLIENT_PIECE']), proofs: seen(['DEPOSIT_PROOF', 'OFFICIAL_PROOF']) };
}
