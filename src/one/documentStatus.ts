// Legal status shown on each document (cahier additionnel § documents). Browser-safe and deterministic:
// an automatic check or a Sankofa draft is never presented as an official act.
import type { DocumentItem, RecordItem } from './types';

export type DocStatus = 'OFFICIAL_VERIFIED' | 'SIGNED' | 'DEPOSIT_PROOF' | 'OFFICIAL_FORM' | 'PREPARED_ACT' | 'SANKOFA_DRAFT' | 'CLIENT_UPLOAD';
/** Name prefixes written by the generators (cepiciForms.server.ts, oscFormalization.server.ts, libraryPack.server.ts). */
export const OFFICIAL_FORM_PREFIXES = ['Formulaire officiel CEPICI', 'Formulaire OSC'] as const;
export const PREPARED_ACT_PREFIX = 'Acte Sankofa One';
export const DOC_STATUS_LABEL: Record<DocStatus, string> = {
  OFFICIAL_VERIFIED: 'Preuve officielle vérifiée',
  SIGNED: 'Signé électroniquement',
  DEPOSIT_PROOF: 'Preuve de dépôt · pas encore le document officiel',
  OFFICIAL_FORM: 'Formulaire officiel rempli · à signer',
  PREPARED_ACT: 'Acte préparé par Sankofa One · à signer',
  SANKOFA_DRAFT: 'Projet préparé par Sankofa · non officiel',
  CLIENT_UPLOAD: 'Pièce ajoutée par toi · non vérifiée',
};
export const DOC_STATUS_HELP: Record<DocStatus, string> = {
  OFFICIAL_VERIFIED: 'Document délivré par l’administration, enregistré par l’équipe après contrôle d’authenticité.',
  SIGNED: 'Signature électronique simple, horodatée et liée à l’empreinte du document.',
  DEPOSIT_PROOF: 'Récépissé ou accusé de dépôt rattaché au dossier : le dossier a été déposé, le document officiel n’est pas encore délivré.',
  OFFICIAL_FORM: 'Formulaire de l’autorité rempli avec les données de ton dossier ; à relire, compléter si besoin et signer avant le dépôt.',
  PREPARED_ACT: 'Acte rédigé à partir de ton dossier ; à relire et signer. Le RCCM et les attestations sont délivrés par l’administration.',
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

/** Ids of deposit receipts attached to a formalization (récépissé, accusé de réception). */
export function depositDocumentIds(records: Pick<RecordItem, 'kind' | 'data'>[]): Set<string> {
  const ids = new Set<string>();
  for (const r of records) {
    if (r.kind !== 'formalizations') continue;
    for (const f of ['depositDocumentId', 'receiptDocumentId']) { const id = (r.data as Record<string, unknown> | undefined)?.[f]; if (typeof id === 'string' && id) ids.add(id); }
  }
  return ids;
}

/** `deposited` is optional so callers that do not know deposit receipts (open API) keep their previous answers. */
export function documentStatus(doc: Pick<DocumentItem, 'id' | 'category'> & { name?: string | undefined }, official: Set<string>, deposited?: Set<string>): DocStatus {
  if (official.has(doc.id)) return 'OFFICIAL_VERIFIED';
  if (doc.category === 'Signés') return 'SIGNED';
  if (deposited?.has(doc.id)) return 'DEPOSIT_PROOF';
  if (doc.category === 'Formalisation' && doc.name) {
    if (OFFICIAL_FORM_PREFIXES.some(p => doc.name!.startsWith(p))) return 'OFFICIAL_FORM';
    if (doc.name.startsWith(PREPARED_ACT_PREFIX)) return 'PREPARED_ACT';
  }
  if (GENERATED.has(doc.category)) return 'SANKOFA_DRAFT';
  return 'CLIENT_UPLOAD';
}
