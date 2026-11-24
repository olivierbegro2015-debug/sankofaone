// Coffre documentaire : recherche, versions et règles de partage sécurisé (module pur, partagé navigateur/serveur).
export const SHARE_MAX_DAYS = 30;
export const SHARE_MAX_DOWNLOADS = 20;

export type ShareState = 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'EXHAUSTED';
export interface ShareLike { expiresAt: string; revokedAt: string | null; downloadCount: number; maxDownloads: number }

export function shareError(input: { recipient?: unknown; days?: unknown; maxDownloads?: unknown }): string | null {
  const recipient = String(input.recipient ?? '').trim();
  if (recipient.length < 2 || recipient.length > 120) return 'Indique le destinataire (nom, cabinet ou e-mail).';
  const days = Number(input.days);
  if (!Number.isInteger(days) || days < 1 || days > SHARE_MAX_DAYS) return `La durée doit être comprise entre 1 et ${SHARE_MAX_DAYS} jours.`;
  const max = Number(input.maxDownloads);
  if (!Number.isInteger(max) || max < 1 || max > SHARE_MAX_DOWNLOADS) return `Le nombre de téléchargements doit être compris entre 1 et ${SHARE_MAX_DOWNLOADS}.`;
  return null;
}

export function shareState(s: ShareLike, at = new Date()): ShareState {
  if (s.revokedAt) return 'REVOKED';
  if (new Date(s.expiresAt).getTime() <= at.getTime()) return 'EXPIRED';
  if (s.downloadCount >= s.maxDownloads) return 'EXHAUSTED';
  return 'ACTIVE';
}

export interface VaultDoc { id: string; name: string; category: string; version: number; createdAt: string; checksum: string }

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');

/** Groupe les versions par nom de fichier : la plus récente d'abord, l'historique ensuite. */
export function groupVersions<T extends VaultDoc>(docs: T[]): { latest: T; older: T[] }[] {
  const byName = new Map<string, T[]>();
  for (const d of docs) byName.set(d.name, [...(byName.get(d.name) ?? []), d]);
  return [...byName.values()]
    .map(list => list.sort((a, b) => b.version - a.version || b.createdAt.localeCompare(a.createdAt)))
    .map(([latest, ...older]) => ({ latest: latest!, older }))
    .sort((a, b) => b.latest.createdAt.localeCompare(a.latest.createdAt));
}

/** Recherche sans accents sur tous les mots : nom, catégorie, empreinte, année ou mois d'ajout. */
export function matchesSearch(d: VaultDoc, query: string, categoryLabel = d.category): boolean {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const date = new Date(d.createdAt);
  const month = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const hay = norm(`${d.name} ${d.category} ${categoryLabel} ${d.checksum.slice(0, 12)} ${month} v${d.version}`);
  return words.every(w => hay.includes(w));
}

/** Liste affichée du coffre : le filtre « Signés » suit le même statut que son compteur (dernière version signée). */
export function visibleGroups<T extends VaultDoc>(docs: T[], f: { category: string; search: string; signedOnly: boolean }, isSigned: (d: T) => boolean, label: (category: string) => string = c => c): { latest: T; older: T[] }[] {
  return groupVersions(docs).filter(g => (!f.signedOnly || isSigned(g.latest))
    && [g.latest, ...g.older].some(d => (f.category === 'Tous' || d.category === f.category) && matchesSearch(d, f.search, label(d.category))));
}

/** Compteurs des catégories : seulement la dernière version de chaque document (comme la liste affichée). */
export function categoryCounts<T extends VaultDoc>(docs: T[]): Record<string, number> {
  const out: Record<string, number> = { Tous: 0 };
  for (const g of groupVersions(docs)) { out['Tous'] = (out['Tous'] ?? 0) + 1; out[g.latest.category] = (out[g.latest.category] ?? 0) + 1; }
  return out;
}
