// Cahier du 17 décembre, UX-05 : sur un téléphone partagé, les montants peuvent être masqués d'un geste.
// Réglage gardé sur l'appareil seulement ; il ne change aucune donnée et ne remplace pas la déconnexion.
import { useSyncExternalStore } from 'react';

const KEY = 'sankofa.hideAmounts.v1';
export const HIDDEN_AMOUNT = '••••';
const listeners = new Set<() => void>();
let memory: boolean | null = null;

const read = (): boolean => {
  if (memory !== null) return memory;
  try { memory = localStorage.getItem(KEY) === '1'; } catch { memory = false; }
  return memory;
};

export function setHideAmounts(hidden: boolean): void {
  memory = hidden;
  try { if (hidden) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* réglage gardé pour cette visite seulement */ }
  listeners.forEach(l => l());
}

/** Faux au rendu serveur et au premier affichage, puis le réglage de l'appareil. */
export function useHideAmounts(): boolean {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, read, () => false);
}

/** Texte montré à la place d'un montant ; la monnaie reste lisible. */
export const maskAmount = (text: string, hidden: boolean, unit = '') => hidden ? `${HIDDEN_AMOUNT}${unit ? ` ${unit}` : ''}` : text;

export type CloseVerdict = 'OK' | 'SHORT' | 'OVER';
/**
 * Clôture de journée : la comparaison se fait toujours, mais montants masqués, l'écart chiffré n'est pas rendu
 * (argent compté + écart = montant attendu : le montrer reviendrait à montrer le montant masqué).
 */
export function closeComparison(counted: number, expected: number, hidden: boolean): { verdict: CloseVerdict; gap: number | null } {
  const diff = counted - expected;
  const verdict: CloseVerdict = diff === 0 ? 'OK' : diff < 0 ? 'SHORT' : 'OVER';
  return { verdict, gap: hidden || diff === 0 ? null : Math.abs(diff) };
}
