// Lot 5 (18 nov. 2026) « Mes dossiers » : pour chaque dossier de création, son étape (les 4 étapes de track.ts,
// la même façon de compter partout) et la seule chose à faire maintenant. Pur et déterministe ; ne change aucun statut.
// L'entreprise n'est dite créée qu'avec OFFICIAL_PROOF_RECORDED (preuve officielle enregistrée).
import type { DocumentItem, RecordItem } from '../types';
import { ENTREPRENANT_ORIGIN } from '../entrepreneurStatus';
import { linkedDocument, submitBlockers } from './express';
import { TRACK_STEPS, trackPosition } from './track';

export type DossierNextTarget = 'create' | 'certificate' | 'documents' | 'wait';
/** Who has to act now, in plain words: the client, or the team while the client waits. */
export const dossierActor = (next: { target: DossierNextTarget }): 'Toi' | 'L’équipe SANKOFA ONE' => next.target === 'wait' ? 'L’équipe SANKOFA ONE' : 'Toi';
export type DossierNext = { id: string; title: string; reason: string; target: DossierNextTarget; initialStep?: number };

export const TRACK_STEP_TITLE: Record<(typeof TRACK_STEPS)[number], string> = {
  saved: 'Dossier enregistré', review: 'Contrôle LEGALIS AFRICA', filing: 'Dépôt auprès de l’autorité', proof: 'Preuve officielle',
};

/** Étape affichée : numéro (1 à 4) et titre ; « terminé » seulement avec la preuve officielle. */
export function dossierStep(status: string): { number: number; of: 4; title: string; finished: boolean } {
  const pos = trackPosition(status);
  if (pos >= 4) return { number: 4, of: 4, title: TRACK_STEP_TITLE.proof, finished: true };
  const i = Math.max(0, pos);
  return { number: i + 1, of: 4, title: TRACK_STEP_TITLE[TRACK_STEPS[i]!], finished: false };
}

export function dossierNext(record: RecordItem, legalForm: string, documents: DocumentItem[]): DossierNext {
  const d = record.data;
  const returned = record.status === 'DRAFT' && d['reviewType'] === 'HUMAN' && typeof d['reviewNote'] === 'string' && d['reviewNote'].trim() !== '';
  if (record.status === 'DRAFT' || record.status === 'INCOMPLETE') {
    if (returned) return { id: 'fix', title: 'Compléter ce que l’équipe demande', reason: `L’équipe demande : ${String(d['reviewNote']).trim().slice(0, 300)}`, target: 'create', initialStep: 2 };
    if (!linkedDocument(d, 'identityDocumentId', documents)) return { id: 'identity', title: 'Ajouter ta CNI ou ton passeport', reason: 'C’est la seule pièce indispensable.', target: 'create', initialStep: 1 };
    const blockers = submitBlockers(record, legalForm, documents);
    if (blockers.length) return { id: 'finish', title: 'Terminer ton dossier', reason: blockers[0]!, target: 'create' };
    return { id: 'submit', title: 'Envoyer ton dossier pour contrôle', reason: 'Tout est prêt : l’équipe ne peut le contrôler qu’une fois envoyé.', target: 'create' };
  }
  if (record.status === 'IN_REVIEW') return { id: 'wait-review', title: 'Rien à faire pour l’instant', reason: 'L’équipe contrôle ton dossier. Tu seras prévenu.', target: 'wait' };
  // An approved « entreprenant » declaration is filed by the client: the next step is theirs, not a wait.
  if (record.status === 'APPROVED' && d['origin'] === ENTREPRENANT_ORIGIN && !d['receiptDocumentId']) return { id: 'receipt', title: 'Ajouter ton justificatif de déclaration', reason: 'Ta déclaration est validée. Fais-la auprès de l’autorité, puis ajoute ici le justificatif reçu.', target: 'create' };
  if (record.status === 'APPROVED' || record.status === 'PREPARED') return { id: 'wait-filing', title: 'Rien à faire pour l’instant', reason: 'Ton dossier est validé. Le dépôt auprès de l’autorité se prépare.', target: 'wait' };
  if (record.status === 'DEPOSIT_REPORTED') {
    if (!d['origin'] && !d['certificateDocumentId']) return { id: 'certificate', title: 'Ajouter ton certificat dès que tu le reçois', reason: 'Le dépôt est signalé. Ton entreprise sera créée quand la preuve officielle sera vérifiée.', target: 'certificate' };
    return { id: 'wait-proof', title: 'Rien à faire pour l’instant', reason: d['origin'] === ENTREPRENANT_ORIGIN ? 'Le justificatif officiel est en attente.' : 'La preuve officielle est en cours de vérification.', target: 'wait' };
  }
  if (record.status === 'OFFICIAL_PROOF_RECORDED') return { id: 'done', title: 'Voir mes documents', reason: 'Preuve officielle enregistrée : ton entreprise est créée.', target: 'documents' };
  return { id: 'wait', title: 'Rien à faire pour l’instant', reason: 'Ton dossier avance. Tu seras prévenu.', target: 'wait' };
}
