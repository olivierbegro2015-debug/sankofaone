// Historique des tarifs payables (point 102). Toute modification de PAYABLE ajoute ici une ligne datée ;
// le test price-history.test.ts refuse un prix sans ligne correspondante. Aucune date n'est inventée :
// `from: null` = tarif d'origine dont la date de décision n'a pas été enregistrée.
import { PAYABLE, type PayableProduct } from './payments';

export type PriceChange = { product: PayableProduct; amount: number; from: string | null; decision: string };

export const PRICE_HISTORY: readonly PriceChange[] = [
  { product: 'FORMALISATION', amount: 20_000, from: null, decision: 'Tarif d’origine (hors frais officiels du guichet)' },
  { product: 'TPE', amount: 5_000, from: null, decision: 'Tarif d’origine' },
  { product: 'PME', amount: 15_000, from: null, decision: 'Tarif d’origine' },
  { product: 'MODIFICATION', amount: 20_000, from: null, decision: 'Tarif d’origine (hors frais du greffe)' },
  { product: 'TPE_AN', amount: 50_000, from: '2026-12-06', decision: 'Offres 2027 validées par Olivier BEGRO' },
  { product: 'PME_AN', amount: 150_000, from: '2026-12-06', decision: 'Offres 2027 validées par Olivier BEGRO' },
];

/** Tarif en vigueur selon l'historique (dernière ligne du produit). */
export const currentFromHistory = (product: PayableProduct) => [...PRICE_HISTORY].reverse().find(c => c.product === product)?.amount ?? null;

/** Produits dont le prix serveur ne correspond pas à l'historique (doit rester vide). */
export const historyGaps = () => (Object.keys(PAYABLE) as PayableProduct[]).filter(p => currentFromHistory(p) !== PAYABLE[p].amount);
