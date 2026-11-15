// Generic dormant HTTPS client for the adapters in outbound.ts. Never called from the browser; the engine checks
// staff role, country scope and consent first. Results are informative only and never record an official proof.
import { OUTBOUND, validReference, type OutboundOp } from './outbound';

export type OutboundResult = { httpStatus: number; reference: string | null; status: string | null; message: string | null };
type Env = Record<string, string | undefined>;

export function outboundConfigured(id: string, env: Env = process.env) {
  const a = OUTBOUND[id];
  return Boolean(a && env[a.env[0]] && env[a.env[1]]);
}

function endpoint(base: string, path: string) {
  const url = new URL(path, base.endsWith('/') ? base : base + '/');
  if (url.protocol !== 'https:') throw new Error('Le service doit être joignable en HTTPS.');
  return url;
}

const pick = (j: Record<string, unknown>, k: string, max: number) => typeof j[k] === 'string' && (j[k] as string).trim() ? (j[k] as string).trim().slice(0, max) : null;

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const text = (await res.text()).slice(0, 200_000);
  try { const j = JSON.parse(text); return j && typeof j === 'object' && !Array.isArray(j) ? j as Record<string, unknown> : {}; } catch { return {}; }
}

/** Connection check: authenticated GET on the base URL; only the HTTP status is kept. */
export async function outboundPing(id: string, env: Env = process.env, fetcher: typeof fetch = fetch): Promise<{ httpStatus: number }> {
  const a = OUTBOUND[id];
  if (!a) throw new Error('Service inconnu.');
  const base = env[a.env[0]], key = env[a.env[1]];
  if (!base || !key) throw new Error('Service non activé : adresse et clé d’accès à renseigner.');
  const res = await fetcher(endpoint(base, ''), { headers: { authorization: `Bearer ${key}`, accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
  await res.body?.cancel();
  return { httpStatus: res.status };
}

export async function outboundCall(id: string, opId: string, input: { reference?: string | undefined; payload?: Record<string, unknown> | undefined; idempotencyKey: string }, env: Env = process.env, fetcher: typeof fetch = fetch): Promise<OutboundResult> {
  const a = OUTBOUND[id];
  const o: OutboundOp | undefined = a?.ops.find(x => x.id === opId);
  if (!a || !o) throw new Error('Opération inconnue pour ce service.');
  const base = env[a.env[0]], key = env[a.env[1]];
  if (!base || !key) throw new Error('Service non activé : adresse et clé d’accès à renseigner.');
  let path = o.path;
  if (path.includes('{ref}')) {
    if (!input.reference || !validReference(input.reference)) throw new Error('Référence invalide.');
    path = path.replace('{ref}', encodeURIComponent(input.reference));
  }
  const headers: Record<string, string> = { authorization: `Bearer ${key}`, accept: 'application/json' };
  const init: RequestInit = { method: o.method, headers, signal: AbortSignal.timeout(20_000) };
  if (o.method === 'POST') { headers['content-type'] = 'application/json'; headers['idempotency-key'] = input.idempotencyKey; init.body = JSON.stringify(input.payload ?? {}); }
  const res = await fetcher(endpoint(base, path), init);
  const j = await readJson(res);
  if (!res.ok) throw new Error(`Le service a répondu ${res.status}${pick(j, 'message', 300) ? ` : ${pick(j, 'message', 300)}` : ''}.`);
  return { httpStatus: res.status, reference: pick(j, 'reference', 160) ?? pick(j, 'id', 160), status: pick(j, 'status', 60), message: pick(j, 'message', 500) };
}
