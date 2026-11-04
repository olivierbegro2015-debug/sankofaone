/** Adaptateur API CEPICI, prêt mais dormant : il n'appelle rien tant que CEPICI_API_URL et CEPICI_API_KEY ne sont pas fournis après convention signée.
 * Contrat attendu (à ajuster à la spécification officielle) : POST {base}/deposits -> { reference, receivedAt, receiptUrl? }. */
export type CepiciDeposit = { dossierId: string; businessName: string; legalForm: string; city: string; activity: string; documents: { name: string; checksum: string; base64: string }[] };
export type CepiciReceipt = { reference: string; receivedAt: string; receiptUrl?: string | undefined };

export function cepiciConfigured(env: Record<string, string | undefined> = process.env) {
  return Boolean(env['CEPICI_API_URL'] && env['CEPICI_API_KEY']);
}

export async function cepiciSubmit(payload: CepiciDeposit, env: Record<string, string | undefined> = process.env, fetcher: typeof fetch = fetch): Promise<CepiciReceipt> {
  const base = env['CEPICI_API_URL'], key = env['CEPICI_API_KEY'];
  if (!base || !key) throw new Error('API CEPICI non activée : convention et identifiants requis.');
  const url = new URL('deposits', base.endsWith('/') ? base : base + '/');
  if (url.protocol !== 'https:') throw new Error('L’API CEPICI doit être en HTTPS.');
  const res = await fetcher(url, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'idempotency-key': payload.dossierId }, body: JSON.stringify(payload), signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`CEPICI a refusé le dépôt (${res.status}).`);
  const j = await res.json() as Partial<CepiciReceipt>;
  if (typeof j.reference !== 'string' || !j.reference.trim() || j.reference.length > 160) throw new Error('Réponse CEPICI sans référence de dépôt.');
  const receivedAt = typeof j.receivedAt === 'string' && !Number.isNaN(Date.parse(j.receivedAt)) ? j.receivedAt : new Date().toISOString();
  return { reference: j.reference.trim(), receivedAt, receiptUrl: typeof j.receiptUrl === 'string' && j.receiptUrl.startsWith('https://') ? j.receiptUrl : undefined };
}
