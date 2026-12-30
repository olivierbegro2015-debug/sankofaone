// WhatsApp voice notes → text for Djeli. Real speech recognition by a commercial model (Lovable AI),
// only for accounts linked to the number, in the platform's official languages, never twice for one note.
// The transcript is not stored separately: it only travels into Djeli's answer.
import type { SupabaseClient } from '@supabase/supabase-js';
import { waMode, graphVersion, WA_GATEWAY_URL } from './whatsappTransport.server';

type Db = SupabaseClient<any>;
export const VOICE_MAX_BYTES = 2_000_000; // about 2 minutes of WhatsApp voice (Opus)
export const VOICE_MODEL: 'openai/gpt-transcribe' = 'openai/gpt-transcribe';
const ASR_LANGS = new Set(['fr', 'en', 'pt', 'es', 'ar']);

export const VOICE_LINK_REPLY = 'Pour que Djeli IA écoute tes messages vocaux, lie ce numéro à ton compte : SANKOFA ONE › Paramètres › WhatsApp, puis envoie LIER suivi du code. Tu peux aussi écrire ta question.';
export const VOICE_FAILED_REPLY = 'Je n’ai pas pu comprendre ce message vocal. Écris ta question, ou renvoie un vocal court et clair en français, anglais, portugais, espagnol ou arabe. Écris MENU pour voir le menu.';
export const VOICE_TOO_LONG_REPLY = 'Ce message vocal est trop long (2 minutes environ au maximum). Renvoie un vocal plus court ou écris ta question.';
export const VOICE_RESEND_REPLY = 'Ton message vocal précédent n’a pas pu être traité jusqu’au bout. Renvoie-le ou écris ta question.';
export const VOICE_BUDGET_REPLY = 'Tu as atteint la limite de messages vocaux pour aujourd’hui. Écris ta question, ou réessaie demain.';

type Result = { text: string } | { reply: string };

async function readBounded(res: Response, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = res.body?.getReader(); if (!reader) return null;
  const parts: Uint8Array[] = []; let total = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    total += value.byteLength;
    if (total > max) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(total); let o = 0; for (const p of parts) { out.set(p, o); o += p.byteLength; }
  return out;
}

/** Downloads a WhatsApp media file through the active channel, bounded in size. */
export async function downloadWhatsAppMedia(mediaId: string, maxBytes = VOICE_MAX_BYTES): Promise<{ bytes: Uint8Array<ArrayBuffer>; mime: string } | 'too_long' | null> {
  const mode = waMode();
  const headers: Record<string, string> = mode === 'gateway'
    ? { Authorization: `Bearer ${process.env['LOVABLE_API_KEY']}`, 'X-Connection-Api-Key': process.env['WHATSAPP_API_KEY'] ?? '' }
    : mode === 'meta' ? { Authorization: `Bearer ${process.env['WHATSAPP_ACCESS_TOKEN']}` } : {};
  if (!mode) return null;
  const metaUrl = mode === 'gateway' ? `${WA_GATEWAY_URL}/media/${encodeURIComponent(mediaId)}` : `https://graph.facebook.com/${graphVersion()}/${encodeURIComponent(mediaId)}`;
  const info = await fetch(metaUrl, { headers, signal: AbortSignal.timeout(8000) });
  if (!info.ok) throw new Error(`media lookup HTTP_${info.status}`);
  const meta = await info.json() as { url?: string; file_size?: number; mime_type?: string };
  if (typeof meta.url !== 'string' || !meta.url.startsWith('https://')) throw new Error('media lookup no url');
  if (typeof meta.file_size === 'number' && meta.file_size > maxBytes) return 'too_long';
  const file = mode === 'gateway'
    ? await fetch(`${WA_GATEWAY_URL}/media_download`, { headers: { ...headers, 'X-WhatsApp-Media-URL': meta.url }, signal: AbortSignal.timeout(15000) })
    : await fetch(meta.url, { headers, signal: AbortSignal.timeout(15000) });
  if (!file.ok) throw new Error(`media download HTTP_${file.status}`);
  const bytes = await readBounded(file, maxBytes);
  if (!bytes) return 'too_long';
  return { bytes, mime: (meta.mime_type ?? file.headers.get('content-type') ?? 'audio/ogg').split(';')[0]!.trim() };
}

export async function transcribeWhatsAppVoice(db: Db, userId: string | null, messageId: string, mediaId: string | null, lang: string | null): Promise<Result> {
  if (!userId) return { reply: VOICE_LINK_REPLY };
  if (!mediaId) return { reply: VOICE_FAILED_REPLY };
  // Claim the note once: a retry after a crash never re-downloads or re-bills it.
  const { data: claimed, error: claimErr } = await db.from('whatsapp_voice_messages').update({ status: 'TRANSCRIBING' }).eq('message_id', messageId.slice(0, 200)).eq('status', 'RECEIVED').select('message_id');
  if (claimErr) throw new Error(`voice claim failed: ${claimErr.code}`);
  if (!claimed?.length) return { reply: VOICE_RESEND_REPLY };
  const fail = async (code: string, reply: string): Promise<Result> => {
    await db.from('whatsapp_voice_messages').update({ status: 'FAILED', failure_code: code.slice(0, 80) }).eq('message_id', messageId.slice(0, 200));
    return { reply };
  };
  const { reserveAi } = await import('./aiBudget.server');
  if (!(await reserveAi(db, `u:${userId}`, 'whatsapp_voice'))) return fail('budget', VOICE_BUDGET_REPLY);
  try {
    const media = await downloadWhatsAppMedia(mediaId);
    if (media === 'too_long') return fail('too_long', VOICE_TOO_LONG_REPLY);
    if (!media) return fail('no_channel', VOICE_FAILED_REPLY);
    const { transcribeAudio } = await import('@lovable.dev/ai-gateway');
    const res = await transcribeAudio({ model: VOICE_MODEL, file: new Blob([media.bytes], { type: media.mime }), ...(lang && ASR_LANGS.has(lang) ? { language: lang } : {}) }, { signal: AbortSignal.timeout(20_000), maxRetries: 0 });
    const text = String((res as { text?: unknown }).text ?? '').replace(/\s+/g, ' ').trim().slice(0, 2000);
    if (text.length < 2) return fail('empty', VOICE_FAILED_REPLY);
    const { error } = await db.from('whatsapp_voice_messages').update({ status: 'TRANSCRIBED', failure_code: null }).eq('message_id', messageId.slice(0, 200));
    if (error) console.error('voice status', error.code);
    try { (await import('./aiBudget.server')).observeVoice(userId, 'voice_asr', media.bytes, media.mime, text).catch(() => {}); } catch { /* observation only */ }
    return { text };
  } catch (e) {
    console.error('whatsapp voice', e instanceof Error ? e.message.slice(0, 120) : 'error');
    return fail('error', VOICE_FAILED_REPLY);
  }
}
