/** Adaptateur API CEPICI, prêt mais dormant : il n'appelle rien tant que CEPICI_API_URL et CEPICI_API_KEY ne sont pas renseignés.
 * Contrat attendu (à ajuster à la spécification officielle) : POST {base}/deposits -> { reference, receivedAt, receiptUrl? } ;
 * GET {base}/deposits/{reference} -> { reference, status, updatedAt?, message? }. Un statut reçu reste informatif : seule une pièce
 * officielle vérifiée par l'équipe vaut preuve d'immatriculation. */
export type CepiciDeposit = { dossierId: string; businessName: string; legalForm: string; city: string; activity: string; documents: { name: string; checksum: string; base64: string }[] };
export type CepiciReceipt = { reference: string; receivedAt: string; receiptUrl?: string | undefined };

export function cepiciConfigured(env: Record<string, string | undefined> = process.env) {
  return Boolean(env['CEPICI_API_URL'] && env['CEPICI_API_KEY']);
}

export async function cepiciSubmit(payload: CepiciDeposit, env: Record<string, string | undefined> = process.env, fetcher: typeof fetch = fetch): Promise<CepiciReceipt> {
  const base = env['CEPICI_API_URL'], key = env['CEPICI_API_KEY'];
  if (!base || !key) throw new Error('API CEPICI non activée : adresse et clé d’accès à renseigner.');
  const url = new URL('deposits', base.endsWith('/') ? base : base + '/');
  if (url.protocol !== 'https:') throw new Error('L’API CEPICI doit être en HTTPS.');
  const res = await fetcher(url, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'idempotency-key': payload.dossierId }, body: JSON.stringify(payload), signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`CEPICI a refusé le dépôt (${res.status}).`);
  const j = await res.json() as Partial<CepiciReceipt>;
  if (typeof j.reference !== 'string' || !j.reference.trim() || j.reference.length > 160) throw new Error('Réponse CEPICI sans référence de dépôt.');
  const receivedAt = typeof j.receivedAt === 'string' && !Number.isNaN(Date.parse(j.receivedAt)) ? j.receivedAt : new Date().toISOString();
  return { reference: j.reference.trim(), receivedAt, receiptUrl: typeof j.receiptUrl === 'string' && j.receiptUrl.startsWith('https://') ? j.receiptUrl : undefined };
}

export const CEPICI_STATUSES = ['RECEIVED', 'IN_PROGRESS', 'INCOMPLETE', 'REJECTED', 'COMPLETED'] as const;
export type CepiciStatus = { reference: string; status: typeof CEPICI_STATUSES[number] | 'UNKNOWN'; updatedAt: string | null; message: string | null };

/** Lecture seule du suivi d'un dépôt ; ne change aucun statut Sankofa. */
export async function cepiciStatus(reference: string, env: Record<string, string | undefined> = process.env, fetcher: typeof fetch = fetch): Promise<CepiciStatus> {
  const base = env['CEPICI_API_URL'], key = env['CEPICI_API_KEY'];
  if (!base || !key) throw new Error('API CEPICI non activée : adresse et clé d’accès à renseigner.');
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)*$/.test(reference) || reference.length > 160) throw new Error('Référence de dépôt invalide.');
  const url = new URL(`deposits/${encodeURIComponent(reference)}`, base.endsWith('/') ? base : base + '/');
  if (url.protocol !== 'https:') throw new Error('L’API CEPICI doit être en HTTPS.');
  const res = await fetcher(url, { headers: { authorization: `Bearer ${key}`, accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`CEPICI n’a pas répondu au suivi (${res.status}).`);
  const j = await res.json() as Record<string, unknown>;
  const status = CEPICI_STATUSES.find(s => s === j['status']) ?? 'UNKNOWN';
  const updatedAt = typeof j['updatedAt'] === 'string' && !Number.isNaN(Date.parse(j['updatedAt'])) ? j['updatedAt'] : null;
  const message = typeof j['message'] === 'string' ? j['message'].slice(0, 500) : null;
  return { reference, status, updatedAt, message };
}
