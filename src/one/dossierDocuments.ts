/**
 * Browser-safe rules for the « Documents de formalisation » back-office tab (V6.0 lot P1).
 * A document belongs to a dossier only through a recorded link (record_documents): generation in the same
 * request, a document id stored in a dossier field, or the append-only audit chain. Never from a file name.
 */
import type { DocumentItem } from './types';
import { PROCEDURE_CODES, PROCEDURE_LABELS } from './procedureSteps';

export type LinkRole = 'GENERATED' | 'CLIENT_PIECE' | 'DEPOSIT_PROOF' | 'OFFICIAL_PROOF';
export type LinkSource = 'GENERATION' | 'RECORD_FIELD' | 'AUDIT_BACKFILL' | 'MANUAL' | 'CORRECTION';
export interface DossierLink { documentId: string; role: LinkRole; source: LinkSource; field: string; createdAt: string }

/** Audit actions that mark a document produced for the dossier being submitted. */
export const GENERATION_ACTIONS = ['DOCUMENT_CORRECTED', 'FORMALIZATION_DOSSIER_GENERATED', 'CEPICI_DRAFT_GENERATED', 'CEPICI_OFFICIAL_FORM_FILLED', 'OSC_FORM_FILLED', 'LIBRARY_DRAFT_GENERATED', 'NATIONAL_DRAFT_GENERATED', 'ENTREPRENANT_SUMMARY_GENERATED', 'FORMALIZATION_DOCUMENT_REUSED', 'MANDATE_GENERATED'] as const;
export const isGenerationAction = (action: string) => (GENERATION_ACTIONS as readonly string[]).includes(action);

/** Every state, drafts included: the tab is an inventory, not the review queue. */
export const DOSSIER_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'] as const;
export const DOC_PAGE_SIZE = 20;

export const FIELD_LABELS: Record<string, string> = {
  identityDocumentId: 'Pièce d’identité', idDocumentId: 'Pièce d’identité', seatDocumentId: 'Justificatif du siège',
  constitutionDocumentId: 'Acte ou projet constitutif', utilityBillDocumentId: 'Facture d’eau ou d’électricité', lessorIdDocumentId: 'Pièce du bailleur',
  seatPlanDocumentId: 'Plan de localisation (PDF)', seatPlanWordDocumentId: 'Plan de localisation (Word)', marriageDocumentId: 'Acte de mariage', birthExtractDocumentId: 'Extrait de naissance',
  authorizationDocumentId: 'Autorisation d’exercer', claimDocumentId: 'Certificat déclaré', mandateDocumentId: 'Mandat', receiptDocumentId: 'Accusé de réception',
  depositDocumentId: 'Récépissé de dépôt', officialDocumentId: 'Preuve officielle',
};
const procedureField = (field: string) => field.startsWith('postCreation:') ? PROCEDURE_CODES.find(code => field.split(':')[1] === code) : undefined;
export const fieldLabel = (field: string) => {
  const step = procedureField(field);
  return step ? PROCEDURE_LABELS[step] : FIELD_LABELS[field] ?? field.replace(/DocumentId$/, '');
};
export const SOURCE_LABELS: Record<LinkSource, string> = { GENERATION: 'produit pour ce dossier', RECORD_FIELD: 'rattaché dans le dossier', AUDIT_BACKFILL: 'retrouvé dans le journal', MANUAL: 'rattaché par l’équipe', CORRECTION: 'version corrigée après précontrôle' };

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
  const latestProcedurePiece = new Map<string, DossierLink>();
  for (const link of links) {
    const step = procedureField(link.field);
    if (!step || link.source !== 'MANUAL') continue;
    const previous = latestProcedurePiece.get(step);
    if (!previous || link.createdAt > previous.createdAt) latestProcedurePiece.set(step, link);
  }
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
    const step = procedureField(l.field);
    if (step && l.source === 'MANUAL' && latestProcedurePiece.get(step)?.documentId === doc.id) m.fieldCurrent = true;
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

/** Bumped when a generator or template changes: same dossier data + same version = nothing to regenerate. */
export const GENERATOR_VERSION = 'formalisation-2026-11-23';
export type JobState = 'PENDING' | 'PROCESSING' | 'GENERATED' | 'VERIFIED' | 'COMPLETED' | 'FAILED';
export const JOB_LABELS: Record<JobState, string> = { PENDING: 'En attente', PROCESSING: 'Production en cours', GENERATED: 'Fichiers produits', VERIFIED: 'Fichiers contrôlés', COMPLETED: 'Terminé', FAILED: 'Échec — à relancer' };
/** SUBMISSION: dossier sent; REGENERATION: staff new version; PREPARATION: filled on the draft once details + ID card are in. */
export type GenerationTrigger = 'SUBMISSION' | 'REGENERATION' | 'PREPARATION';
export interface GenerationJob { id: string; trigger: GenerationTrigger; state: JobState; attempts: number; documentIds: string[]; errorCode: string | null; createdAt: string; finishedAt: string | null; requestedBy: string | null; updatedAt?: string }
/** A PROCESSING job older than this is considered interrupted and may be retried. */
export const JOB_STALE_MS = 3 * 60_000;
/** Manual retry of a failed job: not more often than this (simple backoff). */
export const JOB_RETRY_MS = 30_000;

/** What to do with an existing job carrying the same idempotency key. */
export function jobDecision(job: Pick<GenerationJob, 'state'> & { updatedAt: string } | null, now = Date.now()): 'RUN' | 'REUSE' | 'BUSY' | 'WAIT' {
  if (!job) return 'RUN';
  if (job.state === 'COMPLETED' || job.state === 'VERIFIED' || job.state === 'GENERATED') return 'REUSE';
  if (job.state === 'FAILED') return now - Date.parse(job.updatedAt) < JOB_RETRY_MS ? 'WAIT' : 'RUN';
  return now - Date.parse(job.updatedAt) < JOB_STALE_MS ? 'BUSY' : 'RUN';
}
/** Only internal drafts produced by Sankofa can receive an internal review; regeneration only while under review or validated. */
export const REGENERABLE_STATUSES = ['IN_REVIEW', 'APPROVED'] as const;
export type ReviewDecision = 'APPROVED_INTERNAL' | 'CHANGES_REQUESTED';
export interface DocumentReview { documentId: string; version: number; decision: ReviewDecision; reviewerName: string; comment: string; createdAt: string; reviewerId?: string; checksum?: string }
/**
 * Four-eyes rule: whoever requested the production of a draft cannot approve it alone. Lot C0: when nobody is
 * recorded as the producer, two different people must approve the same version (one approval is not enough).
 * `approvedBy` = reviewers who already approved this exact version since the last request for changes.
 */
export function reviewError(decision: unknown, comment: unknown, reviewerId: string, producedBy: string | null, approvedBy: readonly string[] = []) {
  if (decision !== 'APPROVED_INTERNAL' && decision !== 'CHANGES_REQUESTED') return 'Décision inconnue.';
  if (typeof comment !== 'string' || comment.trim().length < 3) return 'Indique le motif ou les réserves de ta relecture.';
  if (decision === 'APPROVED_INTERNAL' && producedBy && producedBy === reviewerId) return 'Tu as demandé cette production : une autre personne habilitée doit la valider.';
  if (decision === 'APPROVED_INTERNAL' && !producedBy && approvedBy.includes(reviewerId)) return 'Tu as déjà validé ce document : une deuxième personne habilitée doit aussi le valider.';
  return null;
}

export type ReviewMark = { decision: ReviewDecision; version: number; checksum: string; reviewer: string; createdAt: string };
/** Lot C0: approvals of this exact version and content since the last request for changes, by distinct people. */
export function approvalStatus(reviews: readonly ReviewMark[], version: number, checksum: string, producerKnown: boolean) {
  const mine = reviews.filter(r => r.version === version && r.checksum === checksum).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const lastChange = mine.map(r => r.decision).lastIndexOf('CHANGES_REQUESTED');
  const approvers = [...new Set(mine.slice(lastChange + 1).filter(r => r.decision === 'APPROVED_INTERNAL').map(r => r.reviewer))];
  const needed = producerKnown ? 1 : 2;
  return { approvers, needed, approved: mine.length > 0 && mine.at(-1)!.decision === 'APPROVED_INTERNAL' && approvers.length >= needed };
}

/** Groups the Word and PDF twins of the same act (same name without extension) into one line. */
export function pairFormats<T extends { doc: DocumentItem }>(items: T[]): { key: string; label: string; items: T[] }[] {
  const out = new Map<string, { key: string; label: string; items: T[] }>();
  for (const item of items) {
    const label = item.doc.name.replace(/\.(pdf|docx?)$/i, '');
    const key = `${label}::${item.doc.version}`;
    const g = out.get(key) ?? { key, label, items: [] };
    g.items.push(item);
    out.set(key, g);
  }
  for (const g of out.values()) g.items.sort((a, b) => (a.doc.mimeType === 'application/pdf' ? 0 : 1) - (b.doc.mimeType === 'application/pdf' ? 0 : 1));
  return [...out.values()];
}

/** CSV manifest of a ZIP export: one line per file with its SHA-256 fingerprint. */
export function zipManifest(rows: { folder: string; path: string; doc: DocumentItem }[], dossier: string) {
  const esc = (v: unknown) => { const s = String(v ?? ''); const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
  const head = ['dossier', 'dossier_fichier', 'nom', 'categorie', 'format', 'version', 'taille_octets', 'sha256', 'date'];
  return [head.join(';'), ...rows.map(r => [dossier, r.path, r.doc.name, r.doc.category, r.doc.mimeType, r.doc.version, r.doc.size, r.doc.checksum, r.doc.createdAt].map(esc).join(';'))].join('\n') + '\n';
}

export interface Docs360Query { page: number; category: string | null; linked: 'yes' | 'no' | null; country: string | null; format: 'pdf' | 'word' | 'image' | null; search: string }
export function parseDocs360Query(input: unknown): Docs360Query {
  const o = (input && typeof input === 'object' ? input : {}) as { page?: unknown; category?: unknown; linked?: unknown; country?: unknown; format?: unknown; search?: unknown };
  const base = parseDocQuery({ page: o.page, country: o.country, search: o.search });
  const category = typeof o.category === 'string' && /^[\p{L} '’-]{2,40}$/u.test(o.category) ? o.category : null;
  const linked = o.linked === 'yes' || o.linked === 'no' ? o.linked : null;
  const format = o.format === 'pdf' || o.format === 'word' || o.format === 'image' ? o.format : null;
  return { page: base.page, country: base.country, search: base.search, category, linked, format };
}
export const FORMAT_MIME: Record<'pdf' | 'word' | 'image', string[]> = {
  pdf: ['application/pdf'],
  word: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'],
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
};

// ---- V6.0 lot P2 : suivi technique des productions ----
/** Une production terminée qui a duré plus longtemps est « lente » (à surveiller, pas une erreur). */
export const SLOW_JOB_MS = 30_000;
/** Fenêtre de suivi technique, en jours. */
export const JOB_MONITOR_DAYS = 30;
export type JobHealth = 'OK' | 'RUNNING' | 'SLOW' | 'STUCK' | 'FAILED' | 'RESOLVED';
export const JOB_HEALTH_LABELS: Record<JobHealth, string> = { OK: 'Normale', RUNNING: 'En cours', SLOW: 'Lente', STUCK: 'Bloquée', FAILED: 'En échec', RESOLVED: 'Échec résolu' };
export interface MonitoredJob { id: string; recordId: string; state: JobState; startedAt: string | null; finishedAt: string | null; updatedAt: string; createdAt: string }

/** Durée réelle d'une production terminée (début → fin), sinon null. */
export function jobDurationMs(j: Pick<MonitoredJob, 'startedAt' | 'finishedAt'>): number | null {
  if (!j.startedAt || !j.finishedAt) return null;
  const d = Date.parse(j.finishedAt) - Date.parse(j.startedAt);
  return Number.isFinite(d) && d >= 0 ? d : null;
}

/**
 * État technique d'une production. Un échec est « résolu » seulement si une production plus récente du même dossier
 * s'est terminée ; une production restée en cours au-delà de JOB_STALE_MS est « bloquée ».
 */
export function jobHealth(j: MonitoredJob, all: MonitoredJob[], now = Date.now()): JobHealth {
  if (j.state === 'FAILED') return all.some(o => o.recordId === j.recordId && o.state === 'COMPLETED' && o.createdAt > j.createdAt) ? 'RESOLVED' : 'FAILED';
  if (j.state === 'COMPLETED') { const d = jobDurationMs(j); return d !== null && d > SLOW_JOB_MS ? 'SLOW' : 'OK'; }
  if (now - Date.parse(j.updatedAt) <= JOB_STALE_MS) return 'RUNNING';
  // A stuck production is resolved once a newer production of the same dossier completed (relaunch done).
  return all.some(o => o.recordId === j.recordId && o.state === 'COMPLETED' && o.createdAt > j.createdAt) ? 'RESOLVED' : 'STUCK';
}
/** Latest job of a dossier left « en cours » past JOB_STALE_MS (e.g. its failure could not be recorded): the team may relaunch it. */
export function jobNeedsRelaunch(j: Pick<GenerationJob, 'state' | 'createdAt' | 'updatedAt'> | undefined, now = Date.now()): boolean {
  if (!j) return false;
  if (j.state === 'FAILED') return true;
  if (j.state !== 'PROCESSING') return false;
  return now - Date.parse(j.updatedAt ?? j.createdAt) > JOB_STALE_MS;
}
export const needsAttention = (h: JobHealth) => h === 'FAILED' || h === 'STUCK' || h === 'SLOW';

/** Percentile par rang le plus proche (p entre 0 et 100) ; null sans valeur. */
export function percentile(values: number[], p: number): number | null {
  const s = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return null;
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))]!;
}

/** Indicateurs de la fenêtre : volumes par état technique et durées médiane / P95 des productions terminées. */
export function productionStats(jobs: MonitoredJob[], now = Date.now()) {
  const health = jobs.map(j => jobHealth(j, jobs, now));
  const durations = jobs.filter(j => j.state === 'COMPLETED').map(jobDurationMs).filter((d): d is number => d !== null);
  const n = (h: JobHealth) => health.filter(x => x === h).length;
  return { total: jobs.length, completed: n('OK') + n('SLOW'), failed: n('FAILED'), resolved: n('RESOLVED'), stuck: n('STUCK'), slow: n('SLOW'), running: n('RUNNING'), p50Ms: percentile(durations, 50), p95Ms: percentile(durations, 95) };
}
export type JobMonitorFilter = 'attention' | 'all';
export const parseJobMonitorQuery = (input: unknown): { page: number; filter: JobMonitorFilter; country: string | null } => {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const c = o['country'];
  return { page: Math.min(10_000, Math.max(1, Math.floor(Number(o['page'])) || 1)), filter: o['filter'] === 'all' ? 'all' : 'attention', country: typeof c === 'string' && /^[A-Z]{2}$/.test(c) ? c : null };
};
