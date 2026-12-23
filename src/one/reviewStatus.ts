import { isQuote, quoteConverted } from './salesChain';
// V5.4 (REC-024, REC-027) : libellés honnêtes. Un contrôle automatique n'est jamais présenté comme une revue humaine,
// et un document préparé par SANKOFA ONE n'est jamais présenté comme certifié (FNE, DGI, avocat).
import { STATUS_LABELS } from './types';

type Item = { status: string; kind?: string; data?: Record<string, unknown> | null };
export const AUTO_CHECK_LABEL = 'Contrôle automatique — non revu par un juriste';

export const INVOICE_STATUS_LABELS = { IN_REVIEW: 'En vérification interne', APPROVED: 'Validée en interne', AUTO: 'Validée en interne — contrôle automatique' } as const;

export function recordStatusLabel(item: Item): string {
  if (item.kind === 'contracts') return contractReview(item).label;
  if (item.kind === 'invoices' && isQuote(item.data)) return quoteConverted(item.data) ? 'Devis accepté — transformé en facture' : 'Devis — pas encore accepté';
  if (item.kind === 'invoices') {
    // Cahier UX FAC-02 : trois états internes nommés ; aucun ne vaut certification ni paiement.
    if (item.status === 'IN_REVIEW') return INVOICE_STATUS_LABELS.IN_REVIEW;
    if (item.status === 'APPROVED') return item.data?.['autoValidated'] === true ? INVOICE_STATUS_LABELS.AUTO : INVOICE_STATUS_LABELS.APPROVED;
  }
  if (item.status === 'APPROVED' && item.data?.['autoValidated'] === true) return AUTO_CHECK_LABEL;
  return STATUS_LABELS[item.status] ?? item.status;
}

export function exportNotice(kind: string, country: string): string {
  if (kind === 'invoices') return country === 'CI' ? 'Document préparatoire — non certifié FNE' : 'Document préparatoire — non certifié par l’administration fiscale';
  if (kind === 'contracts') return 'Projet de contrat — non validé par un avocat, sans valeur de signature';
  return 'Document de travail — non officiel, non certifié';
}

// V5.4 (§8.1) : statuts de revue d'un contrat, dérivés des données existantes sans les réécrire.
export type ContractReviewState = 'AUTO_GENERATED_DRAFT' | 'TECHNICALLY_CHECKED' | 'AWAITING_HUMAN_REVIEW' | 'HUMAN_REVIEWED' | 'READY_FOR_SIGNATURE' | 'SIGNED';
export const CONTRACT_REVIEW_LABELS: Record<ContractReviewState, string> = {
  AUTO_GENERATED_DRAFT: 'Projet généré — non relu',
  TECHNICALLY_CHECKED: AUTO_CHECK_LABEL,
  AWAITING_HUMAN_REVIEW: 'En attente de relecture humaine',
  HUMAN_REVIEWED: 'Relu par Legalis Africa',
  READY_FOR_SIGNATURE: 'Prêt pour signature',
  SIGNED: 'Signé',
};
export type ContractReview = { state: ContractReviewState; label: string; reviewer?: string; reviewedAt?: string; version?: number };

export function contractReview(item: Item): ContractReview {
  const d = item.data ?? {};
  const make = (state: ContractReviewState, extra: Omit<ContractReview, 'state' | 'label'> = {}): ContractReview => ({ state, label: CONTRACT_REVIEW_LABELS[state], ...extra });
  if (typeof d['signedAt'] === 'string') return make('SIGNED');
  if (item.status === 'IN_REVIEW') return make('AWAITING_HUMAN_REVIEW');
  if (item.status === 'APPROVED') {
    // Une ancienne validation sans trace de revue humaine reste un contrôle automatique (pas de suppression de données).
    if (d['reviewType'] === 'HUMAN' && typeof d['reviewedBy'] === 'string' && d['autoValidated'] !== true)
      return make('HUMAN_REVIEWED', { reviewer: d['reviewedBy'], ...(typeof d['reviewedAt'] === 'string' ? { reviewedAt: d['reviewedAt'] } : {}), ...(typeof d['reviewedRevision'] === 'number' ? { version: d['reviewedRevision'] } : {}) });
    return make('TECHNICALLY_CHECKED');
  }
  return make('AUTO_GENERATED_DRAFT');
}
