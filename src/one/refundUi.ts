/** Message shown after a refund is recorded, by what happened to the sponsor's free month. */
export function refundResultMessage(reward: 'NONE' | 'REVOKED' | 'KEPT_STARTED'): string {
  if (reward === 'REVOKED') return 'Remboursement enregistré. Le mois offert au parrain, pas encore commencé, est retiré.';
  if (reward === 'KEPT_STARTED') return 'Remboursement enregistré. Le mois offert au parrain avait déjà commencé : il le garde.';
  return 'Remboursement enregistré.';
}
