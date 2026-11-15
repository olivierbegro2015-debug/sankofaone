import { sankofaApi } from './api.functions';
import { supabase } from '@/integrations/supabase/client';

// V5.4 : plus aucune copie en clair des réponses sur l'appareil et plus aucun rejeu automatique d'écritures.
// Le travail hors connexion passe uniquement par le coffre chiffré (offlineVault.ts), activé volontairement,
// limité aux champs non engageants d'un brouillon, et synchronisé à la demande avec contrôle serveur.
const LEGACY_CACHE = 'one-offline-cache:';
const LEGACY_QUEUE = 'one-offline-queue';
export type LegacyAction = { id: string; userId: string; method: string; path: string; at: string; uncertain?: boolean | undefined };

export class ApiRequestError extends Error {
  constructor(message: string, public status: number, public code?: string, public details?: unknown) { super(message); }
}
/** Conservé pour compatibilité : n'est plus levé (aucune mise en file automatique). */
export class QueuedOffline extends Error {}

const offlineNow = () => typeof navigator !== 'undefined' && !navigator.onLine;
let activeUser = '';

/** Retire les anciennes copies en clair (V5.3). Les anciennes actions en attente restent consultables, jamais rejouées. */
function purgeLegacyCaches() {
  try { for (const key of Object.keys(localStorage)) if (key.startsWith(LEGACY_CACHE) || key === LEGACY_QUEUE) localStorage.removeItem(key); } catch { /* stockage indisponible */ }
}
async function userScope() {
  const { data } = await supabase.auth.getSession();
  activeUser = data.session?.user.id ?? '';
  purgeLegacyCaches();
  if (!activeUser) throw new ApiRequestError('Connecte-toi pour accéder à tes données.', 401);
  return activeUser;
}
/** Compte connecté (vide si aucune session). */
export async function currentUserId() { const { data } = await supabase.auth.getSession(); return data.session?.user.id ?? ''; }
export function clearOfflinePrivateData() { purgeLegacyCaches(); activeUser = ''; reads.clear(); }

/** Anciennes actions hors ligne V5.3 de ce compte : affichées pour revue, sans leur contenu, jamais renvoyées. */
export function legacyActions(userId: string): LegacyAction[] {
  try { return (JSON.parse(localStorage.getItem(`${LEGACY_QUEUE}:${userId}`) || '[]') as (LegacyAction & { body?: unknown })[]).filter(q => q.userId === userId).map(({ id, userId: u, method, path, at, uncertain }) => ({ id, userId: u, method, path, at, uncertain })); } catch { return []; }
}
export function deleteLegacyAction(userId: string, id?: string) {
  const key = `${LEGACY_QUEUE}:${userId}`;
  try {
    const rest = id ? (JSON.parse(localStorage.getItem(key) || '[]') as LegacyAction[]).filter(q => q.id !== id) : [];
    if (rest.length) localStorage.setItem(key, JSON.stringify(rest)); else localStorage.removeItem(key);
  } catch { localStorage.removeItem(key); }
  window.dispatchEvent(new Event('one:vault'));
}

// Fluidité : lectures fréquentes partagées en mémoire (jamais sur l'appareil) pendant quelques secondes,
// requêtes identiques simultanées fusionnées, tout vidé à la moindre écriture ou au changement de compte.
// Les téléchargements et exports (journalisés côté serveur) ne sont jamais mis en mémoire.
const READ_TTL_MS = 8000;
const CACHEABLE = /^\/v2\/(session|notifications|businesses\/[0-9a-f-]{36}\/(workspace|subscription)|admin\/(overview|review|dashboard|funnel|matrix|integrations)|admin\/dossier-documents\/[0-9a-f-]{36})$/i;
const reads = new Map<string, { at: number; value?: unknown; pending?: Promise<unknown> }>();
let readsOwner = '';
export function isCacheableRead(method: string, path: string) { return method === 'GET' && CACHEABLE.test(path); }
/** Vide les lectures en mémoire (après une écriture faite hors de request()). */
export function invalidateApiCache() { reads.clear(); }

/** Appel brut : renvoie statut, code et détails structurés sans lever d'erreur métier. */
export async function rawCall(method: string, path: string, body?: unknown) {
  await userScope();
  if (method === 'GET') return sankofaApi({ data: { method, path, body } }) as Promise<{ ok: true; result: unknown } | { ok: false; status: number; code?: string; message: string; details?: unknown }>;
  reads.clear();
  try { return await (sankofaApi({ data: { method, path, body } }) as Promise<{ ok: true; result: unknown } | { ok: false; status: number; code?: string; message: string; details?: unknown }>); }
  finally { reads.clear(); }
}

/** Same call shape as the original app; routes to the secure server function. */
/** `fresh` : ignore la mémoire (lecture après une action faite par un autre canal, ex. signature ou partage). */
/** Back-office « visite en mode test » of a desk: answers locally and refuses every write (see desk/demo.ts). */
type DemoRoute = (method: string, path: string, body: unknown) => Promise<unknown> | undefined;
let demoRoute: DemoRoute | null = null;
export function setDemoRoute(route: DemoRoute | null) { demoRoute = route; reads.clear(); }

export async function request<T>(path: string, options: { method?: string; body?: string; fresh?: boolean } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const body = options.body ? JSON.parse(options.body) : undefined;
  if (demoRoute) { const hit = demoRoute(method, path, body); if (hit) return hit as Promise<T>; }
  const user = await userScope();
  if (user !== readsOwner) { reads.clear(); readsOwner = user; }
  if (method !== 'GET') { reads.clear(); try { return await send<T>(method, path, body); } finally { reads.clear(); } }
  if (isCacheableRead(method, path) && !offlineNow()) {
    const hit = options.fresh ? undefined : reads.get(path);
    if (hit?.pending) return hit.pending as Promise<T>;
    if (hit && Date.now() - hit.at < READ_TTL_MS) return hit.value as T;
    const pending = send<T>(method, path, body);
    const entry: { at: number; value?: unknown; pending?: Promise<unknown> } = { at: Date.now(), pending };
    reads.set(path, entry);
    try { const value = await pending; if (reads.get(path) === entry) { entry.value = value; entry.at = Date.now(); delete entry.pending; } return value; }
    catch (e) { if (reads.get(path) === entry) reads.delete(path); throw e; }
  }
  return send<T>(method, path, body);
}

async function send<T>(method: string, path: string, body: unknown): Promise<T> {
  if (offlineNow()) throw new ApiRequestError(method === 'GET' ? 'Pas de connexion : cette page a besoin d’Internet. Tes brouillons chiffrés restent disponibles dans « Hors connexion ».' : 'Pas de connexion : rien n’a été envoyé. Réessaie une fois connecté, ou prépare ton brouillon dans le coffre hors connexion.', 0, 'OFFLINE');
  let response;
  try { response = await sankofaApi({ data: { method, path, body } }); }
  catch (e) {
    if (method === 'GET' || !(e instanceof TypeError)) throw e;
    throw new ApiRequestError('La connexion a été interrompue. Vérifie le résultat avant de réessayer : l’action a peut-être été enregistrée.', 0, 'UNKNOWN_RESULT');
  }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('one:session-expired'));
    const r = response as { status: number; code?: string; message?: string; details?: unknown };
    throw new ApiRequestError(r.message || `La demande a échoué (${r.status}). Réessaie.`, r.status, r.code, r.details);
  }
  return response.result as T;
}
