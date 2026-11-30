// Direct sending of an invoice to the DGI FNE platform with the company's own API key (encrypted at rest).
import type { SupabaseClient } from '@supabase/supabase-js';
import { fneApiUrl, fneReadiness, parseFneResponse, toFnePayload } from './eInvoice';
import { fail } from './engineBase.server';

type Row = Record<string, unknown>;

async function aesKey() {
  const secret = process.env['FNE_KEY_SECRET'];
  if (!secret) fail(503, 'FNE_UNAVAILABLE', 'L’envoi FNE n’est pas disponible pour le moment.');
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
const b64 = (a: Uint8Array) => btoa(String.fromCharCode(...a));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function encrypt(text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(), new TextEncoder().encode(text)));
  return `${b64(iv)}.${b64(ct)}`;
}
async function decrypt(blob: string) {
  const [iv, ct] = blob.split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv ?? '') }, await aesKey(), unb64(ct ?? '')));
}

export async function fneStatus(db: SupabaseClient, businessId: string) {
  const [{ data: c, error: credentialError }, { data: subs, error: submissionError }] = await Promise.all([
    db.from('fne_credentials').select('api_url,key_hint,updated_at').eq('business_id', businessId).maybeSingle(),
    db.from('fne_submissions').select('record_id,status,fne_reference,verification_url,warning,error_message,created_at').eq('business_id', businessId).order('created_at', { ascending: false }).limit(200),
  ]);
  if (credentialError || submissionError) fail(503, 'FNE_STATUS_UNAVAILABLE', 'Le résultat FNE n’a pas pu être lu. Rien n’a été envoyé. Actualise avant de continuer.');
  return { configured: Boolean(c), apiUrl: c?.api_url ?? null, keyHint: c?.key_hint ?? null, updatedAt: c?.updated_at ?? null, submissions: (subs ?? []) as Row[] };
}

export async function saveFneCredentials(db: SupabaseClient, businessId: string, userId: string, body: Row) {
  const apiUrl = fneApiUrl(body['apiUrl']);
  if (!apiUrl) fail(400, 'INVALID_INPUT', 'Colle l’adresse de l’API donnée dans ton espace FNE (https://….dgi.gouv.ci).');
  const key = typeof body['apiKey'] === 'string' ? body['apiKey'].trim() : '';
  if (key.length < 16 || key.length > 500 || /\s/.test(key)) fail(400, 'INVALID_INPUT', 'Clé FNE invalide : copie-la telle quelle depuis ton espace FNE.');
  const { error } = await db.from('fne_credentials').upsert({ business_id: businessId, api_url: apiUrl, key_ciphertext: await encrypt(key), key_hint: `…${key.slice(-4)}`, updated_by: userId, updated_at: new Date().toISOString() });
  if (error) fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.');
  return fneStatus(db, businessId);
}

export async function deleteFneCredentials(db: SupabaseClient, businessId: string) {
  await db.from('fne_credentials').delete().eq('business_id', businessId);
  return fneStatus(db, businessId);
}

export async function sendInvoiceToFne(db: SupabaseClient, businessId: string, userId: string, record: { id: string; status?: string; data: Row }) {
  if (!fneReadiness(record.data as never).ready) fail(400, 'FNE_INCOMPLETE', 'Complète d’abord les points FNE manquants de la facture.');
  const { data: done } = await db.from('fne_submissions').select('fne_reference').eq('record_id', record.id).eq('status', 'SIGNED').maybeSingle();
  if (done) fail(409, 'ALREADY_SENT', `Cette facture a déjà été certifiée par la FNE (${done.fne_reference}).`);
  const { data: c } = await db.from('fne_credentials').select('api_url,key_ciphertext').eq('business_id', businessId).maybeSingle();
  if (!c) fail(409, 'FNE_NOT_CONFIGURED', 'Ajoute d’abord la clé FNE de ton entreprise.');
  const apiUrl = fneApiUrl(c.api_url); if (!apiUrl) fail(409, 'FNE_NOT_CONFIGURED', 'Adresse FNE invalide : enregistre-la à nouveau.');
  const key = await decrypt(String(c.key_ciphertext));
  const reference = String(record.data['reference'] ?? record.id);
  let status = 0; let json: unknown = null;
  try {
    const res = await fetch(`${apiUrl}/external/invoices/sign`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(toFnePayload(record.data as never, reference)), signal: AbortSignal.timeout(20000), redirect: 'error' });
    status = res.status; json = await res.json().catch(() => null);
  } catch (e) { console.error('fne send', (e as Error).name); }
  const parsed = status >= 200 && status < 300 ? parseFneResponse(json) : null;
  const message = parsed ? null : status === 401 || status === 403 ? 'La DGI refuse la clé FNE : vérifie-la dans ton espace FNE.' : status ? `La plateforme FNE a refusé la facture (code ${status}).` : 'La plateforme FNE ne répond pas. Réessaie plus tard.';
  const row = { business_id: businessId, record_id: record.id, status: parsed ? 'SIGNED' : 'REJECTED', fne_reference: parsed?.reference ?? null, verification_url: parsed?.verificationUrl ?? null, warning: parsed?.warning ?? null, http_status: status || null, error_message: message, sent_by: userId };
  await db.from('fne_submissions').insert(row);
  if (!parsed) fail(502, 'FNE_REJECTED', message ?? 'Envoi refusé.');
  return { reference: parsed.reference, verificationUrl: parsed.verificationUrl, warning: parsed.warning };
}
