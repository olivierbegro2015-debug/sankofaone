import { sankofaApi } from './api.functions';
import { supabase } from '@/integrations/supabase/client';
import { lockOfflineVault, offlineOwnerHint, readOfflineSnapshot, storeOfflineSnapshot, unlockedOwner } from './offlineVault';

/**
 * V5.4: ONLY deliberately enabled, encrypted, minimal snapshots are readable offline.
 * All unsafe mutations, confirmations, payments, signatures, uploads, roles and official
 * operations remain online-only. No automatic legacy queue replay.
 */
export class QueuedOffline extends Error {
  constructor() { super('Action locale en attente : elle n’est pas validée par le serveur.'); }
}
let activeUser = '';
function cleanLegacyCache() {
  if (typeof localStorage === 'undefined') return;
  try {
    // Legacy plaintext private caches must not survive V5.4.
    for (const key of Object.keys(localStorage)) {
      // FundingPackPanel has its own pre-V5.4 draft store; do not erase unsent user work.
      // This legacy financial draft store must be migrated to encrypted opt-in storage separately.
      if (key.startsWith('one-offline-cache:') && !/^one-offline-cache:user:[^:]+:funding:/.test(key)) localStorage.removeItem(key);
    }
    // Legacy offline queues are intentionally preserved for manual recovery only.
    // Their contents must NEVER be automatically replayed (non-idempotent writes).
  } catch { /* browser storage disabled */ }
}
export const pendingCount = () => 0; // Legacy writes are blocked; secure vault tracks pending drafts.
export function clearOfflinePrivateData() {
  cleanLegacyCache();
  lockOfflineVault(); // key disappears from memory, ciphertext remains for opt-in recovery
  activeUser = '';
}
async function userScope(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  activeUser = data.session?.user.id ?? '';
  cleanLegacyCache();
  if (activeUser) return activeUser;
  const hint = offlineOwnerHint();
  if (typeof navigator !== 'undefined' && !navigator.onLine && hint && unlockedOwner() === hint) return hint;
  throw new Error('Connecte-toi pour accéder aux données privées. Hors ligne, déverrouille ton coffre local.');
}
async function call(method: string, path: string, body?: unknown) {
  return sankofaApi({ data: { method, path, body } });
}
export async function request<T>(path: string, options: { method?: string; body?: string } = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const userId = await userScope();
  if (method !== 'GET' && typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Cette opération exige une connexion et la vérification des droits. Les brouillons peuvent être sauvegardés dans le coffre hors ligne.');
  }
  const body = options.body ? JSON.parse(options.body) : undefined;
  let response: Awaited<ReturnType<typeof call>>;
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) throw new TypeError('offline');
    response = await call(method, path, body);
  } catch (e) {
    const networkFailure = e instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);
    if (!networkFailure) throw e;
    if (method !== 'GET') {
      throw new Error('La connexion a été interrompue. Vérifie le résultat sur le serveur avant de recommencer : aucune répétition automatique.');
    }
    const local = await readOfflineSnapshot<T>(userId, path);
    if (local) {
      window.dispatchEvent(new CustomEvent('one:offline-read', { detail: { at: local.at, path } }));
      return local.data;
    }
    throw new Error('Page non disponible hors connexion : active le coffre sécurisé en ligne pour enregistrer les informations autorisées.');
  }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('one:session-expired'));
    throw new Error(response.message || `La demande a échoué (${response.status}). Réessaie.`);
  }
  if (method === 'GET' && activeUser === userId) {
    void storeOfflineSnapshot(userId, path, response.result).catch(() => {});
  }
  return response.result as T;
}

/**
 * Deliberately disabled: the V5.3 localStorage queue could replay payments or submit
 * irreversible forms without idempotency. V5.4 sync happens only in OfflineCenter
 * after identity, permissions and record revisions have been checked.
 */
export async function flushQueue(): Promise<{ sent: number; failed: string[] }> {
  return { sent: 0, failed: [] };
}
