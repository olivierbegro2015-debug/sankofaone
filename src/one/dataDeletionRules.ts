// Browser-safe rules for the team's handling of public data-deletion requests.
// Nothing can be closed as deleted before the requester's identity is recorded as verified.
export type DelStatus = 'RECEIVED_IDENTITY_TO_VERIFY' | 'IDENTITY_VERIFIED' | 'COMPLETED' | 'COMPLETED_WITH_LEGAL_RETENTION' | 'REJECTED_IDENTITY';
export type DelAction = 'verify_identity' | 'complete' | 'complete_with_retention' | 'reject_identity' | 'note';
export const IDENTITY_METHODS = ['account_email', 'account_whatsapp', 'id_document'] as const;
export type IdentityMethod = typeof IDENTITY_METHODS[number];
export const DEADLINE_DAYS = 30;
export const CLOSED: readonly DelStatus[] = ['COMPLETED', 'COMPLETED_WITH_LEGAL_RETENTION', 'REJECTED_IDENTITY'];

export const STATUS_LABEL: Record<DelStatus, string> = {
  RECEIVED_IDENTITY_TO_VERIFY: 'Identité à vérifier', IDENTITY_VERIFIED: 'Identité vérifiée · à supprimer',
  COMPLETED: 'Supprimé', COMPLETED_WITH_LEGAL_RETENTION: 'Supprimé · archives légales gardées', REJECTED_IDENTITY: 'Refusé · identité non confirmée',
};
export const METHOD_LABEL: Record<IdentityMethod, string> = { account_email: 'Confirmé par l’e-mail du compte', account_whatsapp: 'Confirmé par le WhatsApp du compte', id_document: 'Pièce d’identité contrôlée (non conservée)' };

/** Next status for an action, or an error key when the action is not allowed from this status. */
export function nextStatus(current: DelStatus, action: DelAction, method?: string): { status: DelStatus } | { error: string } {
  if (CLOSED.includes(current)) return action === 'note' ? { status: current } : { error: 'Demande déjà clôturée.' };
  switch (action) {
    case 'note': return { status: current };
    case 'verify_identity':
      if (current !== 'RECEIVED_IDENTITY_TO_VERIFY') return { error: 'Identité déjà vérifiée.' };
      if (!IDENTITY_METHODS.includes(method as IdentityMethod)) return { error: 'Choisis comment l’identité a été vérifiée.' };
      return { status: 'IDENTITY_VERIFIED' };
    case 'reject_identity':
      return current === 'RECEIVED_IDENTITY_TO_VERIFY' ? { status: 'REJECTED_IDENTITY' } : { error: 'Identité déjà vérifiée.' };
    case 'complete': case 'complete_with_retention':
      if (current !== 'IDENTITY_VERIFIED') return { error: 'Vérifie d’abord l’identité du demandeur.' };
      return { status: action === 'complete' ? 'COMPLETED' : 'COMPLETED_WITH_LEGAL_RETENTION' };
  }
}

/** Whole days left before the legal answer deadline (negative = late). */
export function daysLeft(dueAt: string, now = Date.now()): number {
  return Math.ceil((Date.parse(dueAt) - now) / 86_400_000);
}
