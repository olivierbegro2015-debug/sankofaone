// F11 SANKOFA TRUST — « D'où vient ce document ? ». Browser-safe, deterministic rules over what the server recorded:
// dossier links (record_documents), generation jobs, internal reviews (four-eyes), the version chain (document_lineage:
// signatures and corrections) and share links. A SHA-256 fingerprint proves the file did not change; it is not, on its
// own, a certification or a qualified signature. Nothing here can turn a document into an official one.
import type { DocStatus } from './documentStatus';

export const TRACE_VERSION = 'SANKOFA-TRUST-2026-11-15';
export type TraceStage = 'CLIENT_UPLOAD' | 'GENERATED' | 'INTERNAL_REVIEWED' | 'SIGNED' | 'DEPOSITED' | 'OFFICIAL';
export const STAGE_LABEL: Record<TraceStage, string> = {
  CLIENT_UPLOAD: 'Pièce ajoutée par l’entreprise',
  GENERATED: 'Produit par Sankofa One',
  INTERNAL_REVIEWED: 'Validé en interne (deux personnes)',
  SIGNED: 'Signé électroniquement',
  DEPOSITED: 'Preuve de dépôt',
  OFFICIAL: 'Document officiel (vérifié par l’équipe)',
};
export const FINGERPRINT_NOTE = 'L’empreinte prouve que le fichier n’a pas changé depuis son enregistrement. Ce n’est ni une certification, ni une signature qualifiée.';

export type TraceLink = { recordId: string; recordTitle: string; role: 'GENERATED' | 'CLIENT_PIECE' | 'DEPOSIT_PROOF' | 'OFFICIAL_PROOF'; source: string; field: string; action: string; createdAt: string };
export type TraceJob = { generatorVersion: string; trigger: string; state: string; finishedAt: string | null };
export type TraceReview = { decision: 'APPROVED_INTERNAL' | 'CHANGES_REQUESTED'; version: number; checksum: string; createdAt: string };
export type TraceVersion = { id: string; name: string; version: number; createdAt: string; checksum: string; relation: 'SIGNED' | 'CORRECTED' };
export type TraceShare = { recipient: string; expiresAt: string; revokedAt: string | null; downloads: number; maxDownloads: number | null };
export type DocumentTraceData = {
  doc: { id: string; name: string; category: string; version: number; createdAt: string; checksum: string; size: number; mimeType: string };
  status: DocStatus; links: TraceLink[]; jobs: TraceJob[]; reviews: TraceReview[];
  /** Older versions this one comes from, nearest first. */ ancestors: TraceVersion[];
  /** Newer versions made from this one, nearest first. */ descendants: TraceVersion[];
  shares: TraceShare[] | null;
};

/** Latest internal review of this exact version and content approved it (a change of file voids an old approval). */
export function internallyReviewed(reviews: readonly TraceReview[], version: number, checksum: string): boolean {
  const mine = reviews.filter(r => r.version === version && r.checksum === checksum).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return mine.at(-1)?.decision === 'APPROVED_INTERNAL';
}

/** Every stage that applies, in the order of the document's life. Official only via the recorded proof. */
export function traceStages(t: Pick<DocumentTraceData, 'doc' | 'status' | 'links' | 'reviews' | 'jobs'>): TraceStage[] {
  const out = new Set<TraceStage>();
  const generated = ['SANKOFA_DRAFT', 'PREPARED_ACT', 'OFFICIAL_FORM'].includes(t.status) || t.links.some(l => l.role === 'GENERATED') || t.jobs.length > 0;
  if (generated) out.add('GENERATED');
  if (!generated && t.status !== 'SIGNED') out.add('CLIENT_UPLOAD');
  if (internallyReviewed(t.reviews, t.doc.version, t.doc.checksum)) out.add('INTERNAL_REVIEWED');
  if (t.status === 'SIGNED') out.add('SIGNED');
  if (t.status === 'DEPOSIT_PROOF' || t.links.some(l => l.role === 'DEPOSIT_PROOF')) out.add('DEPOSITED');
  if (t.status === 'OFFICIAL_VERIFIED') out.add('OFFICIAL');
  const order: TraceStage[] = ['CLIENT_UPLOAD', 'GENERATED', 'INTERNAL_REVIEWED', 'SIGNED', 'DEPOSITED', 'OFFICIAL'];
  return order.filter(s => out.has(s));
}

export type FileVerdict = 'SAME' | 'NEWER' | 'OLDER' | 'DIFFERENT';
/** Compares a file hashed in the visitor's browser with this version and its recorded chain. */
export function compareFile(sha: string, t: Pick<DocumentTraceData, 'doc' | 'ancestors' | 'descendants'>): FileVerdict {
  const h = sha.toLowerCase();
  if (h === t.doc.checksum) return 'SAME';
  if (t.descendants.some(v => v.checksum === h)) return 'NEWER';
  if (t.ancestors.some(v => v.checksum === h)) return 'OLDER';
  return 'DIFFERENT';
}
export const VERDICT_TEXT: Record<FileVerdict, string> = {
  SAME: 'Identique : ce fichier est exactement ce document, sans aucun changement.',
  NEWER: 'Version plus récente du même document (signée ou corrigée après celle-ci).',
  OLDER: 'Ancienne version du même document, gardée telle quelle.',
  DIFFERENT: 'Attention : ce fichier ne correspond ni à ce document ni à ses versions. Il a pu être modifié.',
};

export type ShareState = 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'USED_UP';
/** A share link works only while not stopped, not expired and under its download limit. */
export function shareState(s: TraceShare, now = new Date()): ShareState {
  if (s.revokedAt) return 'REVOKED';
  if (Date.parse(s.expiresAt) <= now.getTime()) return 'EXPIRED';
  if (s.maxDownloads !== null && s.downloads >= s.maxDownloads) return 'USED_UP';
  return 'ACTIVE';
}
export const SHARE_STATE_LABEL: Record<ShareState, string> = { ACTIVE: 'Actif', EXPIRED: 'Expiré', REVOKED: 'Arrêté', USED_UP: 'Limite de téléchargements atteinte' };

export const ACTION_LABEL: Record<string, string> = {
  FORMALIZATION_DOSSIER_GENERATED: 'Dossier de création', CEPICI_DRAFT_GENERATED: 'Projet CEPICI', CEPICI_OFFICIAL_FORM_FILLED: 'Formulaire officiel CEPICI rempli',
  OSC_FORM_FILLED: 'Formulaire OSC rempli', LIBRARY_DRAFT_GENERATED: 'Bibliothèque de contrats', NATIONAL_DRAFT_GENERATED: 'Acte national', ENTREPRENANT_SUMMARY_GENERATED: 'Résumé entreprenant',
  FORMALIZATION_DOCUMENT_REUSED: 'Document repris du dossier', DOCUMENT_CORRECTED: 'Correction après précontrôle',
};
