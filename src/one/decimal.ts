/** Nombre tapé à la française ou à l’anglaise : « 7,5 », « 7.5 », « 200 000 », « 200.000 ». Vide ou illisible = 0. */
export function parseDecimal(v: string): number {
  let t = v.replace(/[\s\u00a0\u202f]/g, '');
  if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
