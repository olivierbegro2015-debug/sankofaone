/** Montant tapé ou collé : chiffres et espaces seulement. Une virgule, un point ou un signe est refusé (null),
 *  jamais supprimé en silence : « 1000,50 » ne devient pas 100 050. */
export function wholeAmount(raw: string): string | null {
  const t = raw.replace(/[\s\u00a0\u202f]/g, '');
  return /^\d{0,13}$/.test(t) ? t : null;
}
