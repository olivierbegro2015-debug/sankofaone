import { sankofaApi } from './api.functions';

// Mode hors ligne : les lectures réussies sont gardées sur l'appareil ; les écritures faites
// sans connexion sont mises en file d'attente puis envoyées dans l'ordre au retour du réseau.
// Le serveur reste seul juge : chaque écriture rejouée repasse par les mêmes contrôles.
const CACHE = 'one-offline-cache:';
const QUEUE = 'one-offline-queue';
type Queued = { id: string; method: string; path: string; body?: unknown; at: string };

export class QueuedOffline extends Error { constructor() { super('Pas de connexion : votre action est enregistrée sur cet appareil et sera envoyée dès le retour du réseau.'); } }

const isOffline = (e?: unknown) => (typeof navigator !== 'undefined' && !navigator.onLine) || e instanceof TypeError;
function readQueue(): Queued[] { try { return JSON.parse(localStorage.getItem(QUEUE) || '[]') as Queued[]; } catch { return []; } }
function writeQueue(q: Queued[]) { localStorage.setItem(QUEUE, JSON.stringify(q)); window.dispatchEvent(new CustomEvent('one:queue', { detail: q.length })); }
export const pendingCount = () => readQueue().length;

async function call(method: string, path: string, body?: unknown) {
  return sankofaApi({ data: { method, path, body } });
}

/** Same call shape as the original app; routes to the secure server function. */
export async function request<T>(path: string, options: { method?: string; body?: string } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const body = options.body ? JSON.parse(options.body) : undefined;
  let response;
  try {
    if (method !== 'GET' && isOffline()) throw new TypeError('offline');
    response = await call(method, path, body);
  } catch (e) {
    if (!isOffline(e)) throw e;
    if (method === 'GET') {
      const cached = localStorage.getItem(CACHE + path);
      if (cached) return JSON.parse(cached) as T;
      throw new Error('Pas de connexion et aucune donnée enregistrée sur cet appareil pour cette page.');
    }
    try { writeQueue([...readQueue(), { id: crypto.randomUUID(), method, path, body, at: new Date().toISOString() }]); }
    catch { throw new Error('Pas de connexion, et cette action est trop volumineuse pour être gardée hors ligne. Réessayez une fois connecté.'); }
    throw new QueuedOffline();
  }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('one:session-expired'));
    throw new Error(response.message || `La demande a échoué (${response.status}). Réessayez.`);
  }
  if (method === 'GET') { try { localStorage.setItem(CACHE + path, JSON.stringify(response.result)); } catch { /* espace plein */ } }
  return response.result as T;
}

let flushing = false;
/** Rejoue la file d'attente ; renvoie le nombre d'actions envoyées et les erreurs refusées par le serveur. */
export async function flushQueue(): Promise<{ sent: number; failed: string[] }> {
  if (flushing || !navigator.onLine) return { sent: 0, failed: [] };
  flushing = true; let sent = 0; const failed: string[] = [];
  try {
    for (const item of readQueue()) {
      try {
        const r = await call(item.method, item.path, item.body);
        if (!r.ok) failed.push(r.message || `Action refusée (${r.status})`);
        sent++;
      } catch (e) { if (isOffline(e)) break; failed.push((e as Error).message); sent++; }
      writeQueue(readQueue().filter(q => q.id !== item.id));
    }
  } finally { flushing = false; }
  if (sent) window.dispatchEvent(new CustomEvent('one:synced', { detail: { sent, failed } }));
  return { sent, failed };
}
