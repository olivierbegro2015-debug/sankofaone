// TVA sur les honoraires Sankofa, réglable par pays (points de base : 1800 = 18 %). 0 % sans réglage.
// Même calcul que prepare_sankofa_payment / prepare_subscription_upgrade : arrondi à l'unité, après remise.
export const MAX_VAT_BP = 5000;
export const vatOf = (amount: number, bp: number) => Math.round((amount * bp) / 10000);
export const withVat = (amount: number, bp: number) => amount + vatOf(amount, bp);
export const vatPercentLabel = (bp: number) => `${(bp / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`;
/** « 18 », « 18,5 » ou « 0 » → points de base ; null si invalide. */
export function parseVatPercent(input: string): number | null {
  const t = input.trim().replace(',', '.').replace(/\s*%$/, '');
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return null;
  const bp = Math.round(Number(t) * 100);
  return bp >= 0 && bp <= MAX_VAT_BP ? bp : null;
}
