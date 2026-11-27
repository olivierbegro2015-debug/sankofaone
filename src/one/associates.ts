// Associés d'une société à plusieurs : identité, apport en FCFA et parts calculées (browser-safe, partagé navigateur/serveur).
export type Associate = { name: string; address: string; contribution: number };
export type AssociateShare = Associate & { parts: number; from: number; to: number };
export const MULTI_ASSOCIATE_FORMS = ['SARL', 'SAS', 'SA'] as const;
export const MAX_ASSOCIATES = 20;
/** Valeur nominale minimale d'une part de SARL (AUSCGIE art. 311). */
export const SARL_MIN_SHARE_VALUE = 5_000;

export function parseAssociates(raw: unknown): Associate[] | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let v: unknown; try { v = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(v) || v.length > MAX_ASSOCIATES) return null;
  const out: Associate[] = [];
  for (const a of v) {
    if (!a || typeof a !== 'object') return null;
    const o = a as Record<string, unknown>;
    if (typeof o['name'] !== 'string' || typeof o['address'] !== 'string' || typeof o['contribution'] !== 'number') return null;
    out.push({ name: o['name'].trim().slice(0, 120), address: o['address'].trim().slice(0, 200), contribution: o['contribution'] });
  }
  return out;
}

/** null si la répartition est cohérente ; sinon un message simple. */
export function associatesError(list: Associate[], capital: number | undefined, shareValue: number | undefined, form: string): string | null {
  if (list.length < 2) return 'Ajoute au moins deux associés.';
  if (list.some(a => a.name.length < 2)) return 'Indique le nom de chaque associé.';
  if (list.some(a => !Number.isSafeInteger(a.contribution) || a.contribution < 1)) return 'Chaque associé doit apporter un montant.';
  if (!capital) return 'Indique d’abord le capital.';
  const total = list.reduce((s, a) => s + a.contribution, 0);
  if (total !== capital) return `Les apports (${total.toLocaleString('fr-FR')} FCFA) doivent être égaux au capital (${capital.toLocaleString('fr-FR')} FCFA).`;
  if (!shareValue || !Number.isSafeInteger(shareValue) || shareValue < 1) return 'Indique la valeur d’une part.';
  if (form === 'SARL' && shareValue < SARL_MIN_SHARE_VALUE) return `Une part de SARL vaut au moins ${SARL_MIN_SHARE_VALUE.toLocaleString('fr-FR')} FCFA.`;
  if (list.some(a => a.contribution % shareValue !== 0)) return 'Chaque apport doit correspondre à un nombre entier de parts.';
  return null;
}

/** Parts numérotées dans l'ordre des associés : 1 à n, puis n+1… */
export function shareAllocation(list: Associate[], shareValue: number): AssociateShare[] {
  let next = 1;
  return list.map(a => { const parts = a.contribution / shareValue; const r = { ...a, parts, from: next, to: next + parts - 1 }; next += parts; return r; });
}
