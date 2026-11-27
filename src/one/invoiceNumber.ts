/** Numéro chronologique par entreprise et par année : FAC-2026-000001 (attribué côté serveur). */
export function invoiceReference(year: number, n: number): string {
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(n) || n < 1) throw new Error('Numéro de facture invalide.');
  return `FAC-${year}-${String(n).padStart(6, '0')}`;
}
