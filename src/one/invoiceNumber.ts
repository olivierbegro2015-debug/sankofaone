/** Numéro chronologique par entreprise et par année : FAC-2026-000001, avoir AV-2026-000002 (même suite, attribuée côté serveur). */
export function invoiceReference(year: number, n: number, credit = false): string {
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(n) || n < 1) throw new Error('Numéro de facture invalide.');
  return `${credit ? 'AV' : 'FAC'}-${year}-${String(n).padStart(6, '0')}`;
}
/** Un avoir annule tout ou partie d'une facture validée, jamais plus que son montant, jamais un autre avoir. */
export function creditNoteError(original: { status: string; amount: number; isCredit: boolean }, creditAmount: number, alreadyCredited = 0): string | null {
  if (original.isCredit) return 'Un avoir ne peut pas porter sur un autre avoir.';
  if (original.status !== 'APPROVED') return 'Un avoir ne peut porter que sur une facture validée.';
  if (!Number.isFinite(creditAmount) || creditAmount < 1 || creditAmount > original.amount) return 'Le montant de l’avoir ne peut pas dépasser celui de la facture.';
  if (creditAmount + alreadyCredited > original.amount) return 'Cette facture a déjà des avoirs : leur total ne peut pas dépasser le montant de la facture.';
  return null;
}
