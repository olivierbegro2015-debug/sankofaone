// Associés d'une société à plusieurs : identité, apports en numéraire et/ou en nature (FCFA) et parts calculées (browser-safe, partagé navigateur/serveur).
export type Associate = { name: string; address: string; contribution: number; inKind?: number; inKindDescription?: string };
export type AssociateShare = Associate & { parts: number; from: number; to: number };
export type ContributionKind = 'numeraire' | 'nature' | 'mixte';
export const MULTI_ASSOCIATE_FORMS = ['SARL', 'SAS', 'SA'] as const;
export const MAX_ASSOCIATES = 20;
/** Valeur nominale minimale d'une part de SARL (AUSCGIE art. 311). */
export const SARL_MIN_SHARE_VALUE = 5_000;
/** SARL : commissaire aux apports évitable si aucun apport en nature ne dépasse 5 000 000 FCFA et leur total ne dépasse pas la moitié du capital (AUSCGIE art. 312). */
export const SARL_IN_KIND_SINGLE_LIMIT = 5_000_000;

const inKindOf = (a: Associate) => a.inKind ?? 0;
/** Apport total d'un associé (numéraire + nature). */
export const totalContribution = (a: Associate) => a.contribution + inKindOf(a);

export function parseAssociates(raw: unknown): Associate[] | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let v: unknown; try { v = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(v) || v.length > MAX_ASSOCIATES) return null;
  const out: Associate[] = [];
  for (const a of v) {
    if (!a || typeof a !== 'object') return null;
    const o = a as Record<string, unknown>;
    if (typeof o['name'] !== 'string' || typeof o['address'] !== 'string' || typeof o['contribution'] !== 'number') return null;
    if (o['inKind'] !== undefined && typeof o['inKind'] !== 'number') return null;
    if (o['inKindDescription'] !== undefined && typeof o['inKindDescription'] !== 'string') return null;
    const item: Associate = { name: o['name'].trim().slice(0, 120), address: o['address'].trim().slice(0, 200), contribution: o['contribution'] };
    if (typeof o['inKind'] === 'number' && o['inKind'] !== 0) { item.inKind = o['inKind']; item.inKindDescription = String(o['inKindDescription'] ?? '').trim().slice(0, 300); }
    out.push(item);
  }
  return out;
}

/** numéraire, nature ou mixte selon les apports saisis. */
export function contributionKind(list: Associate[]): ContributionKind {
  const cash = list.some(a => a.contribution > 0); const kind = list.some(a => inKindOf(a) > 0);
  return kind ? (cash ? 'mixte' : 'nature') : 'numeraire';
}

/** Un commissaire aux apports doit évaluer les apports en nature : toujours en SA/SAS, en SARL sauf exemption de l'art. 312. */
export function needsContributionAuditor(list: Associate[], capital: number, form: string): boolean {
  const kinds = list.map(inKindOf).filter(n => n > 0);
  if (!kinds.length) return false;
  if (form !== 'SARL') return true;
  const total = kinds.reduce((s, n) => s + n, 0);
  return kinds.some(n => n > SARL_IN_KIND_SINGLE_LIMIT) || total > capital / 2;
}

/** Écart chiffré entre les apports et le capital, dit sans rien corriger à la place du client. */
export function capitalGapText(total: number, capital: number): string {
  const gap = capital - total;
  if (gap === 0) return '';
  return gap > 0 ? `Il manque ${gap.toLocaleString('fr-FR')} FCFA.` : `Il y a ${(-gap).toLocaleString('fr-FR')} FCFA en trop.`;
}
/** null si la répartition est cohérente ; sinon un message simple. */
export function associatesError(list: Associate[], capital: number | undefined, shareValue: number | undefined, form: string): string | null {
  if (list.length < 2) return 'Ajoute au moins deux associés.';
  if (list.some(a => a.name.length < 2)) return 'Indique le nom de chaque associé.';
  if (list.some(a => !Number.isSafeInteger(a.contribution) || a.contribution < 0 || !Number.isSafeInteger(inKindOf(a)) || inKindOf(a) < 0)) return 'Les apports doivent être des montants entiers.';
  if (list.some(a => totalContribution(a) < 1)) return 'Chaque associé doit apporter un montant.';
  if (list.some(a => inKindOf(a) > 0 && (a.inKindDescription ?? '').length < 3)) return 'Décris chaque bien apporté en nature.';
  if (!capital) return 'Indique d’abord le capital.';
  const total = list.reduce((s, a) => s + totalContribution(a), 0);
  if (total !== capital) return `Les apports (${total.toLocaleString('fr-FR')} FCFA) doivent être égaux au capital (${capital.toLocaleString('fr-FR')} FCFA). ${capitalGapText(total, capital)}`;
  if (!shareValue || !Number.isSafeInteger(shareValue) || shareValue < 1) return 'Indique la valeur d’une part.';
  if (form === 'SARL' && shareValue < SARL_MIN_SHARE_VALUE) return `Une part de SARL vaut au moins ${SARL_MIN_SHARE_VALUE.toLocaleString('fr-FR')} FCFA.`;
  if (list.some(a => totalContribution(a) % shareValue !== 0)) return 'Chaque apport doit correspondre à un nombre entier de parts.';
  return null;
}

/** Parts numérotées dans l'ordre des associés : 1 à n, puis n+1… */
export function shareAllocation(list: Associate[], shareValue: number): AssociateShare[] {
  let next = 1;
  return list.map(a => { const parts = totalContribution(a) / shareValue; const r = { ...a, parts, from: next, to: next + parts - 1 }; next += parts; return r; });
}

/** Libellé d'apport pour les actes : « 500 000 F CFA en numéraire et un véhicule (300 000 F CFA) en nature ». */
export function contributionText(a: Associate, fmt: (n: number) => string): string {
  const cash = a.contribution > 0 ? `${fmt(a.contribution)} F CFA en numéraire` : '';
  const kind = inKindOf(a) > 0 ? `${a.inKindDescription} évalué à ${fmt(inKindOf(a))} F CFA en nature` : '';
  return [cash, kind].filter(Boolean).join(' et ');
}
