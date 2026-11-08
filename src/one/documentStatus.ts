// Legal status shown on each document (cahier additionnel § documents). Browser-safe and deterministic:
// an automatic check or a Sankofa draft is never presented as an official act.
import type { DocumentItem, RecordItem } from './types';

export type DocStatus = 'OFFICIAL_VERIFIED' | 'SIGNED' | 'SANKOFA_DRAFT' | 'CLIENT_UPLOAD';
export const DOC_STATUS_LABEL: Record<DocStatus, string> = {
  OFFICIAL_VERIFIED: 'Preuve officielle vérifiée',
  SIGNED: 'Signé électroniquement',
  SANKOFA_DRAFT: 'Projet préparé par Sankofa · non officiel',
  CLIENT_UPLOAD: 'Pièce ajoutée par toi · non vérifiée',
};
export const DOC_STATUS_HELP: Record<DocStatus, string> = {
  OFFICIAL_VERIFIED: 'Document délivré par l’administration, enregistré par l’équipe après contrôle d’authenticité.',
  SIGNED: 'Signature électronique simple, horodatée et liée à l’empreinte du document.',
  SANKOFA_DRAFT: 'Projet à relire et à signer ; il ne vaut pas acte officiel.',
  CLIENT_UPLOAD: 'Pièce que tu as déposée ; elle n’a pas encore été vérifiée.',
};

/** Categories written only by Sankofa generators (creation packs, contracts, plans). */
const GENERATED = new Set(['Formalisation', 'Contrats']);

/** Ids of documents recorded by staff as official proof on a formalization. */
export function officialDocumentIds(records: Pick<RecordItem, 'kind' | 'status' | 'data'>[]): Set<string> {
  const ids = new Set<string>();
  for (const r of records) {
    const id = (r.data as Record<string, unknown> | undefined)?.['officialDocumentId'];
    if (r.kind === 'formalizations' && r.status === 'OFFICIAL_PROOF_RECORDED' && typeof id === 'string') ids.add(id);
  }
  return ids;
}

export function documentStatus(doc: Pick<DocumentItem, 'id' | 'category'>, official: Set<string>): DocStatus {
  if (official.has(doc.id)) return 'OFFICIAL_VERIFIED';
  if (doc.category === 'Signés') return 'SIGNED';
  if (GENERATED.has(doc.category)) return 'SANKOFA_DRAFT';
  return 'CLIENT_UPLOAD';
}
