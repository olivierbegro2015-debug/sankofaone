import { sankofaApi } from './api.functions';
import { supabase } from '@/integrations/supabase/client';

// Mode hors ligne : les lectures réussies sont gardées sur l'appareil ; les écritures faites
// sans connexion sont mises en file d'attente puis envoyées dans l'ordre au retour du réseau.
// Le serveur reste seul juge : chaque écriture rejouée repasse par les mêmes contrôles.
const CACHE = 'one-offline-cache:';
const QUEUE = 'one-offline-queue';
type Queued = { id: string; userId: string; method: string; path: string; body?: unknown; at: string; uncertain?: boolean };

export class QueuedOffline extends Error { constructor() { super('Pas de connexion : votre action est enregistrée sur cet appareil et sera envoyée dès le retour du réseau.'); } }

const isOffline = (e?: unknown) => (typeof navigator !== 'undefined' && !navigator.onLine) || e instanceof TypeError;
let activeUser = '';
function readQueue(userId = activeUser): Queued[] { if (!userId) return []; try { return (JSON.parse(localStorage.getItem(`${QUEUE}:${userId}`) || '[]') as Queued[]).filter(q => q.userId === userId); } catch { return []; } }
function writeQueue(q: Queued[], userId: string) { localStorage.setItem(`${QUEUE}:${userId}`, JSON.stringify(q)); window.dispatchEvent(new CustomEvent('one:queue', { detail: activeUser === userId ? q.length : 0 })); }
export const pendingCount = () => readQueue().length;
async function userScope() {
  const { data } = await supabase.auth.getSession();
  activeUser = data.session?.user.id ?? '';
  // Retire legacy unscoped stores: they cannot safely be attributed to an account.
  for (const key of Object.keys(localStorage)) if (key === QUEUE || key.startsWith(CACHE) && !key.startsWith(`${CACHE}user:`)) localStorage.removeItem(key);
  if (!activeUser) throw new Error('Connectez-vous pour accéder à vos données.');
  return activeUser;
}
export function clearOfflinePrivateData() {
  for (const key of Object.keys(localStorage)) if (key.startsWith(CACHE)) localStorage.removeItem(key);
  activeUser = '';
}

async function call(method: string, path: string, body?: unknown) {
  return sankofaApi({ data: { method, path, body } });
}

/** Same call shape as the original app; routes to the secure server function. */
export async function request<T>(path: string, options: { method?: string; body?: string } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const body = options.body ? JSON.parse(options.body) : undefined;
  const userId = await userScope();
  const cacheKey = `${CACHE}user:${userId}:${path}`;
  const startedOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  let response;
  try {
    if (method !== 'GET' && isOffline()) throw new TypeError('offline');
    response = await call(method, path, body);
  } catch (e) {
    if (!isOffline(e)) throw e;
    if (method === 'GET') {
      if (await userScope() !== userId) throw new Error('Le compte actif a changé.');
      const cached = !path.startsWith('/v2/admin') && !path.includes('/download') ? localStorage.getItem(cacheKey) : null;
      if (cached) return JSON.parse(cached) as T;
      throw new Error('Pas de connexion et aucune donnée enregistrée sur cet appareil pour cette page.');
    }
    if (!startedOffline) throw new Error('La connexion a été interrompue. Vérifiez le résultat avant de réessayer : l’action a peut-être été enregistrée.');
    if (path.startsWith('/v2/admin') || path.endsWith('/sign')) throw new Error('Cette opération nécessite une connexion active.');
    try { writeQueue([...readQueue(userId), { id: crypto.randomUUID(), userId, method, path, body, at: new Date().toISOString() }], userId); }
    catch { throw new Error('Pas de connexion, et cette action est trop volumineuse pour être gardée hors ligne. Réessayez une fois connecté.'); }
    throw new QueuedOffline();
  }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('one:session-expired'));
    throw new Error(response.message || `La demande a échoué (${response.status}). Réessayez.`);
  }
  if (method === 'GET' && !path.startsWith('/v2/admin') && !path.includes('/download') && await userScope() === userId) { try { localStorage.setItem(cacheKey, JSON.stringify(response.result)); } catch { /* espace plein */ } }
  return response.result as T;
}

let flushing = false;
/** Rejoue la file d'attente ; renvoie le nombre d'actions envoyées et les erreurs refusées par le serveur. */
export async function flushQueue(): Promise<{ sent: number; failed: string[] }> {
  if (flushing || !navigator.onLine) return { sent: 0, failed: [] };
  flushing = true; let sent = 0; const failed: string[] = [];
  try {
    const userId = await userScope();
    for (const item of readQueue(userId)) {
      if (await userScope() !== userId) break;
      if (item.uncertain) { failed.push('Vérifiez le résultat de l’action interrompue avant toute nouvelle tentative.'); break; }
      try {
        const r = await call(item.method, item.path, item.body);
        if (!r.ok) { failed.push(r.message || `Action refusée (${r.status})`); break; }
        sent++;
      } catch (e) { writeQueue(readQueue(userId).map(q => q.id === item.id ? { ...q, uncertain: true } : q), userId); failed.push((e as Error).message); break; }
      writeQueue(readQueue(userId).filter(q => q.id !== item.id), userId);
    }
  } finally { flushing = false; }
  if (sent) window.dispatchEvent(new CustomEvent('one:synced', { detail: { sent, failed } }));
  return { sent, failed };
}
