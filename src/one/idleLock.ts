// Cahier cybersécurité du 19 décembre 2026 (C01.02), repris par les cahiers GUDE-PME (SEC-02) et préformalisation
// (PF10.01) : sur un poste partagé, la session des agents et des administrateurs se ferme après 15 minutes sans
// geste humain. Les lectures automatiques de l'application ne comptent pas : seuls le clavier, la souris et le
// toucher repoussent l'échéance. Pure et sans effet : le verrou réel est posé par le serveur (idleLock.functions.ts).
export const IDLE_LOCK_MS = 15 * 60_000;
/** Gestes qui prouvent qu'une personne est devant l'écran. */
export const HUMAN_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;
const KEY = 'sankofa.lastHumanAt.v1';

export type IdleAccount = { isAdmin?: boolean | undefined; desk?: string | null | undefined; reviewer?: unknown; isPartner?: boolean | undefined; partnerStatus?: string | null | undefined };
/** Comptes qui voient les dossiers d'autres personnes : équipe, relecteur, agents de guichet, partenaires approuvés. */
export function idleLockApplies(s: IdleAccount | null | undefined): boolean {
  if (!s) return false;
  return Boolean(s.isAdmin || s.desk || s.reviewer || (s.isPartner && s.partnerStatus === 'APPROVED'));
}
export const idleExpired = (lastHumanAt: number, now: number, limit = IDLE_LOCK_MS) => now - lastHumanAt >= limit;

/** Dernier geste, partagé entre les onglets du même navigateur (un onglet actif garde les autres ouverts). */
export function readLastHuman(fallback: number): number {
  try { const v = Number(localStorage.getItem(KEY)); return Number.isFinite(v) && v > 0 ? Math.max(v, fallback) : fallback; } catch { return fallback; }
}
export function writeLastHuman(at: number): void {
  try { localStorage.setItem(KEY, String(at)); } catch { /* gardé pour cet onglet seulement */ }
}
