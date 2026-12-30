// Server-only WhatsApp Business Cloud API channel: Meta signature check, idempotent processing, replies.
// Secrets are read inside functions (per-request env on Workers) and never logged or returned.
import { simpleWaText, waReplyPayload, waSentText } from './whatsappSimple';
import { GREETING, SCREEN_KEY, bannerToSend, readChoiceId, staleButtonText, waScreenKey } from './whatsappPremium';
import { normalizeWaCommand } from './whatsappIntent';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { WaLang } from './whatsappTransactionCatalog';
import { botTurn, maskWa, normalizeState, trackingText, LINK_LOCK_MS, LINK_MAX_ATTEMPTS, type BotTurn } from './whatsappBot';
import { publicBaseUrl } from './publicUrl';
import { VOICE_NOTE_REPLY, WHATSAPP_AUDIO_MIMES, whatsappAudioPayload } from './nativeVoice';
import { readTransaction, transactionAiEnabled, transactionNeedsNative, transactionTurn, transactionVoiceReply } from './whatsappTransaction';

type Db = SupabaseClient<any>;
import { graphVersion, waEndpoint, waErrorCode, waMode, waPostMessage } from './whatsappTransport.server';
export { waMode } from './whatsappTransport.server';
export const MAX_WEBHOOK_BYTES = 1024 * 1024;

/** A channel can send and receive: the Lovable WhatsApp connection, or the complete set of direct Meta secrets. */
export function whatsappConfigured(): boolean {
  const mode = waMode();
  if (mode === 'gateway') return true;
  return mode === 'meta' && Boolean(process.env['WHATSAPP_APP_SECRET'] && process.env['WHATSAPP_VERIFY_TOKEN']);
}

const enc = new TextEncoder();
const toHex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');

export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a); const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Meta signs the exact raw body: X-Hub-Signature-256 = "sha256=" + hex(HMAC-SHA256(app secret, body)). */
export async function verifyMetaSignature(rawBody: Uint8Array, header: string | null, appSecret: string): Promise<boolean> {
  if (!header || !appSecret) return false;
  const m = /^sha256=([0-9a-f]{64})$/i.exec(header.trim());
  if (!m) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = toHex(await crypto.subtle.sign('HMAC', key, new Uint8Array(rawBody) as Uint8Array<ArrayBuffer>));
  const signature = m[1];
  return Boolean(signature && safeEqual(expected, signature.toLowerCase()));
}

export async function sha256Hex(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(value)));
}

/** Saisie gardée (carnet ou devis) de ce compte, avec quelque chose de déjà saisi. */
function readStoredWork(raw: string, userId: string): { userId: string; step: string; expiresAt: number; today?: string; paused?: boolean } | null {
  try {
    const d = JSON.parse(raw) as { v?: unknown; userId?: unknown; step?: unknown; expiresAt?: unknown };
    return d && d.v === 1 && d.userId === userId && typeof d.step === 'string' && d.step !== 'business' && d.step !== 'menu' && typeof d.expiresAt === 'number' ? d as never : null;
  } catch { return null; }
}

/** CONTINUER : la saisie reprend à la même question (le code secret reste demandé avant toute écriture). */
async function resumeWork(turn: BotTurn, kind: 'carnet' | 'invoices', lang: WaLang): Promise<BotTurn> {
  const key = kind === 'carnet' ? (await import('./whatsappCarnet')).WA_CARNET_KEY : (await import('./whatsappSales')).WA_SALES_KEY;
  const stored = JSON.parse(turn.state.answers[key] ?? 'null');
  if (!stored) return turn;
  const data = { ...stored, paused: false, expiresAt: Date.now() + 30 * 60_000 };
  const state = { ...turn.state, answers: { ...turn.state.answers, [key]: JSON.stringify(data) } };
  const reply = kind === 'carnet' ? (await import('./whatsappCarnet')).prompt(data, lang) : (await import('./whatsappSales')).salesPrompt(data, lang);
  return { ...turn, state, action: 'none', replies: [reply] };
}

type SendResult = { sent: true; id?: string | undefined } | { sent: false; code: string };

export async function sendWhatsAppText(to: string, body: string): Promise<SendResult> { return sendWaMessage(to, body, false); }
export async function sendWhatsAppReply(to: string, body: string, screen?: string): Promise<SendResult> { return sendWaMessage(to, body, true, screen); }
async function sendWaMessage(to: string, body: string, interactive: boolean, screen?: string): Promise<SendResult> {
  if (!waMode()) return { sent: false, code: 'NOT_CONFIGURED' };
  if (!/^[0-9]{6,20}$/.test(to)) return { sent: false, code: 'INVALID_RECIPIENT' };
  try {
    const res = await waPostMessage(interactive ? waReplyPayload(to, body, true, screen) : { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: body.slice(0, 4000) } });
    if (!res) return { sent: false, code: 'NOT_CONFIGURED' };
    const text = await res.text();
    if (!res.ok) {
      console.error(`WhatsApp send failed [${res.status}]`); // provider body may contain the recipient: not logged
      return { sent: false, code: waErrorCode(res.status, text) };
    }
    let id: string | undefined;
    try { const m = (JSON.parse(text) as { messages?: { id?: unknown }[] }).messages?.[0]?.id; id = typeof m === 'string' ? m.slice(0, 200) : undefined; } catch { /* identifiant absent */ }
    return { sent: true, id };
  } catch {
    return { sent: false, code: 'NETWORK' };
  }
}

/** Message vocal sortant (voix native validée au format MP3/OGG) : téléverse le média chez Meta puis l'envoie. Non branché automatiquement. */
export async function sendWhatsAppAudio(to: string, bytes: Uint8Array, mime: string): Promise<{ sent: true; id: string } | { sent: false; code: string }> {
  // Media upload needs the direct Meta channel; the Lovable connection does not expose it.
  if (waMode() !== 'meta') return { sent: false, code: waMode() ? 'UNSUPPORTED_CHANNEL' : 'NOT_CONFIGURED' };
  const token = process.env['WHATSAPP_ACCESS_TOKEN']!;
  const phoneId = process.env['WHATSAPP_PHONE_NUMBER_ID']!;
  if (!WHATSAPP_AUDIO_MIMES.includes(mime)) return { sent: false, code: 'UNSUPPORTED_FORMAT' };
  if (!/^[0-9]{6,20}$/.test(to) || !/^[0-9]{5,30}$/.test(phoneId)) return { sent: false, code: 'INVALID_RECIPIENT' };
  const version = graphVersion();
  try {
    const form = new FormData();
    form.append('messaging_product', 'whatsapp'); form.append('type', mime);
    form.append('file', new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime }), 'voix');
    const up = await fetch(`https://graph.facebook.com/${version}/${phoneId}/media`, { method: 'POST', signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${token}` }, body: form });
    if (!up.ok) return { sent: false, code: `MEDIA_HTTP_${up.status}` };
    const media = (await up.json()) as { id?: string };
    if (!media.id) return { sent: false, code: 'MEDIA_NO_ID' };
    const res = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, { method: 'POST', signal: AbortSignal.timeout(8000), headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(whatsappAudioPayload(to, media.id)) });
    if (!res.ok) return { sent: false, code: `HTTP_${res.status}` };
    const j = (await res.json()) as { messages?: { id?: string }[] };
    return { sent: true, id: j.messages?.[0]?.id ?? '' };
  } catch { return { sent: false, code: 'NETWORK' }; }
}

/** Read receipt (blue ticks) for an inbound message the assistant answers. Best effort: never blocks the reply. */
export async function markWhatsAppRead(messageId: string): Promise<boolean> {
  if (!/^[A-Za-z0-9._=:-]{1,200}$/.test(messageId)) return false;
  try {
    const res = await waPostMessage({ messaging_product: 'whatsapp', status: 'read', message_id: messageId }, 5000);
    if (!res) return false;
    await res.text();
    return res.ok;
  } catch { return false; }
}

/** Business-initiated alert through an approved Meta UTILITY template (see whatsappAlerts.ts). Returns the provider message id. */
export async function sendWhatsAppTemplate(to: string, alertType: string, lang: string, params: string[]): Promise<{ sent: true; id: string } | { sent: false; code: string }> {
  if (!waMode()) return { sent: false, code: 'NOT_CONFIGURED' };
  if (!/^[0-9]{6,20}$/.test(to)) return { sent: false, code: 'INVALID_RECIPIENT' };
  const { META_LANG, templateName, ALERT_TYPES, cleanParam } = await import('./whatsappAlerts');
  if (!ALERT_TYPES.includes(alertType as never)) return { sent: false, code: 'UNKNOWN_TEMPLATE' };
  try {
    const res = await waPostMessage({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'template', template: { name: templateName(alertType as never), language: { code: META_LANG[lang as keyof typeof META_LANG] ?? 'fr' }, components: [{ type: 'body', parameters: params.map(p => ({ type: 'text', text: cleanParam(p) })) }] } });
    if (!res) return { sent: false, code: 'NOT_CONFIGURED' };
    const text = await res.text();
    if (!res.ok) {
      const code = waErrorCode(res.status, text);
      console.error(`WhatsApp template send failed [${res.status}] ${code}`);
      return { sent: false, code };
    }
    const id = (JSON.parse(text) as { messages?: { id?: string }[] }).messages?.[0]?.id;
    return id ? { sent: true, id } : { sent: false, code: 'NO_MESSAGE_ID' };
  } catch {
    return { sent: false, code: 'NETWORK' };
  }
}

export const CLAIM_LEASE_MS = 60_000;
/** Inserts the technical log row once and takes a short processing lease; returns false when this message id was
 *  already fully processed or is being processed right now by another delivery (no double turn, no double reply). */
async function claimEvent(db: Db, kind: 'message' | 'status' | 'error', externalId: string, eventType: string): Promise<boolean> {
  const ext = externalId.slice(0, 200);
  const lease = new Date(Date.now() + CLAIM_LEASE_MS).toISOString();
  const { error } = await db.from('whatsapp_events').insert({ kind, external_id: ext, event_type: eventType.slice(0, 40), claimed_until: lease });
  if (!error) return true;
  if (error.code !== '23505') throw new Error(`whatsapp log insert failed: ${error.code}`);
  const { data, error: claimError } = await db.from('whatsapp_events').update({ claimed_until: lease })
    .eq('kind', kind).eq('external_id', ext).is('processed_at', null)
    .or(`claimed_until.is.null,claimed_until.lt.${new Date().toISOString()}`).select('id').maybeSingle();
  if (claimError) throw new Error(`whatsapp log claim failed: ${claimError.code}`);
  if (data) return true;
  const { data: existing, error: readError } = await db.from('whatsapp_events').select('processed_at').eq('kind', kind).eq('external_id', ext).maybeSingle();
  if (readError) throw new Error(`whatsapp log read failed: ${readError.code}`);
  if (existing?.processed_at) return false;
  // A sibling worker can still fail: do not mark this delivery complete before it finishes.
  throw new Error('whatsapp event processing in progress');
}

async function finishEvent(db: Db, kind: string, externalId: string, outcome: string, errorCode: string | null = null) {
  const { error } = await db.from('whatsapp_events').update({ processed_at: new Date().toISOString(), outcome: outcome.slice(0, 40), error_code: errorCode?.slice(0, 40) ?? null }).eq('kind', kind).eq('external_id', externalId.slice(0, 200));
  if (error) throw new Error(`whatsapp log update failed: ${error.code}`);
}

type Contact = { wa_id: string; user_id: string | null; step: string; country: string | null; answers: unknown; handoff_at: string | null; handoff_by?: string | null; opted_out_at: string | null; link_attempts: number; link_locked_until: string | null };

async function loadContact(db: Db, wa: string): Promise<Contact> {
  const { data, error } = await db.from('whatsapp_contacts').select('wa_id,user_id,step,country,answers,handoff_at,handoff_by,opted_out_at,link_attempts,link_locked_until').eq('wa_id', wa).maybeSingle();
  if (error) throw new Error(`whatsapp contact read failed: ${error.code}`);
  if (data) return data as Contact;
  const { data: created, error: insertError } = await db.from('whatsapp_contacts').upsert({ wa_id: wa }, { onConflict: 'wa_id' }).select('wa_id,user_id,step,country,answers,handoff_at,handoff_by,opted_out_at,link_attempts,link_locked_until').single();
  if (insertError) throw new Error(`whatsapp contact create failed: ${insertError.code}`);
  return created as Contact;
}

async function saveContact(db: Db, wa: string, patch: Record<string, unknown>) {
  const { error } = await db.from('whatsapp_contacts').update({ ...patch, updated_at: new Date().toISOString() }).eq('wa_id', wa);
  if (error) throw new Error(`whatsapp contact update failed: ${error.code}`);
}

async function linkAccount(db: Db, contact: Contact, code: string): Promise<string> {
  const nowMs = Date.now();
  if (contact.link_locked_until && Date.parse(contact.link_locked_until) > nowMs) return 'Trop d’essais. Réessaie dans une heure avec un nouveau code.';
  const hash = await sha256Hex(`wa-link:${code}`);
  const { data: row, error } = await db.from('whatsapp_link_codes').select('id,user_id,expires_at,consumed_at').eq('code_hash', hash).maybeSingle();
  if (error) throw new Error(`whatsapp link read failed: ${error.code}`);
  if (!row || row.consumed_at || Date.parse(row.expires_at) <= nowMs) {
    const attempts = contact.link_attempts + 1;
    await saveContact(db, contact.wa_id, attempts >= LINK_MAX_ATTEMPTS ? { link_attempts: 0, link_locked_until: new Date(nowMs + LINK_LOCK_MS).toISOString() } : { link_attempts: attempts });
    return 'Ce code est invalide ou expiré. Demande un nouveau code dans SANKOFA ONE › Paramètres › WhatsApp.';
  }
  const { data: consumed, error: consumeError } = await db.from('whatsapp_link_codes').update({ consumed_at: new Date().toISOString() }).eq('id', row.id).is('consumed_at', null).select('id');
  if (consumeError) throw new Error(`whatsapp link consume failed: ${consumeError.code}`);
  if (!consumed?.length) return 'Ce code a déjà été utilisé. Demande un nouveau code.';
  const { data: unlinked, error: unlinkError } = await db.from('whatsapp_contacts').update({ user_id: null, linked_at: null }).eq('user_id', row.user_id).neq('wa_id', contact.wa_id).select('wa_id');
  try {
    if (unlinkError) throw new Error(`whatsapp unlink failed: ${unlinkError.code}`);
    // Never transfer an unfinished private entry when this phone is linked to a different account.
    await saveContact(db, contact.wa_id, { user_id: row.user_id, linked_at: new Date().toISOString(), link_attempts: 0, link_locked_until: null, ...(contact.user_id !== row.user_id ? { answers: {}, step: 'menu' } : {}) });
  } catch (e) {
    // A link that could not be saved gives the code back, so the client's retry is not told « déjà utilisé ».
    await db.from('whatsapp_link_codes').update({ consumed_at: null }).eq('id', row.id);
    throw e;
  }
  const { cancelRepliesFor } = await import('./whatsappReplies.server');
  await cancelRepliesFor(db, (unlinked ?? []).map((r: { wa_id: string }) => r.wa_id));
  return 'Ton numéro WhatsApp est maintenant lié à ton compte SANKOFA ONE. Écris DOSSIERS pour ouvrir ton espace sécurisé.';
}

async function trackFor(db: Db, userId: string | null): Promise<string> {
  if (!userId) return 'Pour voir tes dossiers, lie d’abord ce numéro à ton compte : ouvre SANKOFA ONE › Paramètres › WhatsApp, puis envoie ici « LIER » suivi du code.';
  const { data: members, error } = await db.from('memberships').select('business_id').eq('user_id', userId).neq('role', 'CASHIER').limit(20);
  if (error) throw new Error(`whatsapp memberships read failed: ${error.code}`);
  const ids = (members ?? []).map(m => m.business_id);
  if (!ids.length) return trackingText([]);
  const { data: businesses, error: bError } = await db.from('businesses').select('name,status,created_at').in('id', ids).order('created_at', { ascending: false }).limit(5);
  if (bError) throw new Error(`whatsapp businesses read failed: ${bError.code}`);
  return trackingText((businesses ?? []).map(b => ({ name: b.name, status: b.status })));
}

async function notifyAdvisors(db: Db, wa: string, linked: boolean) {
  const { data: admins, error } = await db.from('user_roles').select('user_id').eq('role', 'admin').limit(20);
  if (error) throw new Error(`whatsapp admins read failed: ${error.code}`);
  if (!admins?.length) return;
  const rows = admins.map(a => ({ user_id: a.user_id, title: 'Demande de conseiller sur WhatsApp', body: `Un ${linked ? 'client' : 'visiteur'} (numéro ${maskWa(wa)}) demande à parler à un conseiller. Réponds depuis le back-office : Communications › Conversations WhatsApp.` }));
  const { error: insertError } = await db.from('notifications').insert(rows);
  if (insertError) throw new Error(`whatsapp notify failed: ${insertError.code}`);
}

type IncomingMessage = { id?: unknown; from?: unknown; timestamp?: unknown; type?: unknown; text?: { body?: unknown }; audio?: { id?: unknown; mime_type?: unknown; voice?: unknown }; button?: { text?: unknown }; interactive?: { button_reply?: { id?: unknown; title?: unknown }; list_reply?: { id?: unknown; title?: unknown } } };

export function messageText(m: IncomingMessage): string | null {
  const pick = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
  if (m.type === 'text') return pick(m.text?.body);
  if (m.type === 'button') return pick(m.button?.text);
  if (m.type === 'interactive') return pick(m.interactive?.button_reply?.id) ?? pick(m.interactive?.list_reply?.id);
  return null;
}

/** Keep a voice reference durably; a storage failure must be retried, not acknowledged as completed. */
async function recordVoiceNote(db: Db, messageId: string, wa: string, m: IncomingMessage): Promise<void> {
    const a = m.audio ?? {};
    const { error } = await db.from('whatsapp_voice_messages').insert({ message_id: messageId.slice(0, 200), wa_hash: await sha256Hex(wa), media_id: typeof a.id === 'string' ? a.id.slice(0, 200) : null, mime: typeof a.mime_type === 'string' ? a.mime_type.slice(0, 80) : null, is_voice: a.voice === true, status: 'RECEIVED' });
    if (error && error.code !== '23505') throw new Error(`voice note store failed: ${error.code}`);
}

async function dialCodes(): Promise<Record<string, string>> {
  const { WORLD_ROWS } = await import('./countryData');
  const dial: Record<string, string> = {};
  for (const row of WORLD_ROWS.split('\n')) { const [iso, code] = row.split('|'); if (iso && code && code !== '1' && code !== '7') dial[code] = iso; }
  return dial;
}

async function handleMessage(db: Db, m: IncomingMessage) {
  const id = typeof m.id === 'string' ? m.id : null;
  const wa = typeof m.from === 'string' && /^[0-9]{6,20}$/.test(m.from) ? m.from : null;
  if (!id || !wa) return;
  if (!(await claimEvent(db, 'message', id, String(m.type ?? 'unknown')))) return;
  const { inboundReplyTime } = await import('./whatsappReplies');
  const inboundAt = inboundReplyTime(m.timestamp);
  if (!inboundAt) { await finishEvent(db, 'message', id, 'window_closed_or_invalid'); return; }
  // Resume a stored answer, not the AI turn, after a database failure or a duplicate delivery.
  const { data: queued, error: queuedError } = await db.from('whatsapp_reply_outbox').select('message_id').eq('message_id', id).maybeSingle();
  if (queuedError) throw new Error(`whatsapp answer read failed: ${queuedError.code}`);
  if (queued) {
    const { sendQueuedReply } = await import('./whatsappReplies.server');
    await finishEvent(db, 'message', id, 'reply_queued');
    await sendQueuedReply(db, id, sendWhatsAppReply);
    return;
  }
  const contact = await loadContact(db, wa);
  // No country chosen yet: the one of the phone number gives the official language (PAYS changes it at any time).
  if (!contact.country) {
    const { countryFromWa } = await import('./whatsappBot');
    contact.country = countryFromWa(wa, await dialCodes());
  }
  let input = messageText(m);
  // A numbered button carries the key of its message: a tap on an older screen changes nothing (cahier, test R02).
  const tapped = input === null ? null : readChoiceId(input);
  let stale = false;
  if (tapped) {
    if (tapped.key === normalizeState(contact).answers[SCREEN_KEY]) input = tapped.choice;
    else stale = true;
  }
  let turn: BotTurn;
  let heard = '';
  let voiceReply: string | null = null;
  const { readWaCarnet, leavesCarnet, WA_CARNET_KEY } = await import('./whatsappCarnet');
  const carnet = contact.user_id && !contact.opted_out_at && !contact.handoff_at ? readWaCarnet(normalizeState(contact).answers, contact.user_id) : null;
  const { readWaSales, leavesSales, WA_SALES_KEY } = await import('./whatsappSales');
  const activeCarnet = carnet && !carnet.paused ? carnet : null;
  const sales = !activeCarnet && contact.user_id && !contact.opted_out_at && !contact.handoff_at ? readWaSales(normalizeState(contact).answers, contact.user_id) : null;
  if (m.type === 'audio') {
    await recordVoiceNote(db, id, wa, m);
    // Opted-out numbers and conversations handed to an advisor are never sent to speech recognition.
    if (!contact.opted_out_at && !contact.handoff_at && transactionAiEnabled(normalizeState(contact))) {
      const { transcribeWhatsAppVoice } = await import('./whatsappVoice.server');
      const { officialLang } = await import('./simulator');
      const country = normalizeState(contact).country;
      const mediaId = typeof m.audio?.id === 'string' ? m.audio.id.slice(0, 200) : null;
      const r = await transcribeWhatsAppVoice(db, contact.user_id, id, mediaId, readTransaction(normalizeState(contact)).lang ?? (country ? officialLang(country) : null));
      if ('text' in r) { input = r.text; heard = r.text; } else voiceReply = r.reply;
    } else voiceReply = transactionVoiceReply(normalizeState(contact));
  }
  // Still inside the cash book or the quotes and invoices conversation: what is typed there may be a customer name or an
  // amount, so it is kept out of the back-office history (the conversation itself still reads it).
  const inCarnet = Boolean(activeCarnet) && (input === null || stale || !leavesCarnet(input, activeCarnet!));
  const inSales = Boolean(sales && !sales.paused) && (input === null || stale || !leavesSales(input, sales!));
  {
    const { logWhatsAppMessage } = await import('./whatsappMessages.server');
    const { inboundMediaRef, mediaLabel } = await import('./whatsappMedia');
    const ref = inboundMediaRef(m as Record<string, unknown>);
    await logWhatsAppMessage(db, { wa_id: wa, direction: 'in', author: 'client', kind: String(m.type ?? 'unknown').slice(0, 20), body: stale ? '[ancien bouton]' : /^\s*\d{6}\s*$/.test(input ?? '') ? '[code secret masqué]' : inCarnet || inSales ? '[réponse privée]' : input ?? (ref ? (ref.caption ?? mediaLabel(ref.kind)) : `[${String(m.type ?? 'message').slice(0, 20)}]`), meta_message_id: id, ...(ref ? { media_id: ref.mediaId, mime: ref.mime, filename: ref.filename } : {}) });
  }
  // Shown with the answer so the person can see what was understood.
  const heardPrefix = heard ? `🎙️ « ${heard.slice(0, 300)}${heard.length > 300 ? '…' : ''} »\n\n` : '';
  if (stale) {
    const state = normalizeState(contact);
    turn = { state, replies: [staleButtonText(readTransaction(state).lang)], action: 'none' };
  }
  else if (inCarnet) {
    const state = normalizeState(contact);
    const { continueWaCarnet } = await import('./whatsappCarnet.server');
    const { inboundMediaRef } = await import('./whatsappMedia');
    turn = await continueWaCarnet(db, contact.user_id!, state, activeCarnet!, input, readTransaction(state).lang, id, Date.now(), inboundMediaRef(m as Record<string, unknown>));
  }
  else if (inSales) {
    const state = normalizeState(contact);
    const { continueWaSales } = await import('./whatsappSales.server');
    turn = await continueWaSales(db, contact.user_id!, state, sales!, input, readTransaction(state).lang, id, publicBaseUrl());
  }
  else if (input === null) {
    const state = normalizeState(contact);
    const { inboundMediaRef } = await import('./whatsappMedia');
    const { readWaDraft, nativeMediaAnswer, WA_DRAFT_KEY } = await import('./whatsappNative');
    const draft = readWaDraft(state.answers), media = inboundMediaRef(m as Record<string, unknown>);
    if (draft && media && contact.user_id === draft.userId && !contact.opted_out_at && !contact.handoff_at) {
      const native = await (await import('./whatsappNative.server')).nativeContextFor(db, contact.user_id);
      const result = nativeMediaAnswer(draft, id, media, readTransaction(state).lang, native);
      state.answers[WA_DRAFT_KEY] = JSON.stringify(result.draft);
      turn = { state, replies: [result.reply], action: 'none' };
    } else turn = { state, replies: [m.type === 'audio' ? (voiceReply ?? VOICE_NOTE_REPLY) : 'Pour ajouter une pièce, choisis Sécuriser → Documents et signatures → Ajouter une pièce. Écris MENU.'], action: 'none' };
  }
  else {
    // A phone link permits guided collection only. Final business writes still require sankofaApi's session and second step.
    const { nativeContextFor } = await import('./whatsappNative.server');
    const native = contact.user_id && !contact.opted_out_at && !contact.handoff_at && transactionNeedsNative(normalizeState(contact), input) ? await nativeContextFor(db, contact.user_id) : undefined;
    const before = normalizeState(contact);
    // MENU, une salutation ou une préférence mettent la saisie en pause (CONTINUER la reprend) ; STOP et liaison l'effacent.
    const { RESUME_WORDS } = await import('./whatsappTransaction');
    const word = normalizeWaCommand(input);
    const abandons = /^(STOP|ARRET|DESABONNER)$/.test(word) || /^(LIER|LINK)\b/.test(word);
    const reachable = Boolean(contact.user_id && !contact.opted_out_at && !contact.handoff_at) && !abandons;
    let pendingWork: 'carnet' | 'invoices' | undefined, expiredWork: 'carnet' | 'invoices' | undefined;
    for (const [key, kind] of [[WA_CARNET_KEY, 'carnet'], [WA_SALES_KEY, 'invoices']] as const) {
      const raw = before.answers[key];
      if (!raw) continue;
      const work = reachable ? readStoredWork(raw, contact.user_id!) : null;
      if (work && work.expiresAt > Date.now()) { before.answers[key] = JSON.stringify({ ...work, paused: true }); pendingWork ??= kind; }
      else if (work) {
        // Une saisie expirée est nommée une fois, quand la personne salue ou veut continuer.
        if (GREETING.test(word) || RESUME_WORDS.test(word) || word === 'MENU') { delete before.answers[key]; expiredWork ??= kind; }
      } else delete before.answers[key];
    }
    // The first name is read only for a greeting, and only when the person turned private mode off.
    let firstName: string | null = null;
    if (contact.user_id && !contact.opted_out_at && GREETING.test(normalizeWaCommand(input)) && readTransaction(before).open) {
      const { data: u } = await db.auth.admin.getUserById(contact.user_id);
      const v = u?.user?.user_metadata?.['first_name'];
      firstName = typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : null;
    }
    turn = transactionTurn(before, input, publicBaseUrl(), { workflowId: id, firstName, ...(native ? { native } : {}), ...(pendingWork ? { pendingWork } : {}), ...(expiredWork ? { expiredWork } : {}) });
    if (turn.action === 'drop-work') { delete turn.state.answers[WA_CARNET_KEY]; delete turn.state.answers[WA_SALES_KEY]; }
    if (turn.action === 'resume-work' && pendingWork) turn = await resumeWork(turn, pendingWork, readTransaction(turn.state).lang);
    if (turn.action === 'carnet' && !contact.opted_out_at && !contact.handoff_at) {
      const { beginWaCarnet } = await import('./whatsappCarnet.server');
      turn = await beginWaCarnet(db, contact.user_id, turn.state, readTransaction(turn.state).lang, Date.now(), turn.carnetStart);
    }
    if (turn.action === 'sales' && !contact.opted_out_at && !contact.handoff_at) {
      const { beginWaSales } = await import('./whatsappSales.server');
      turn = await beginWaSales(db, contact.user_id, turn.state, readTransaction(turn.state).lang, publicBaseUrl());
    }
  }

  const optedOut = Boolean(contact.opted_out_at);
  if (optedOut && turn.action !== 'optin') { await finishEvent(db, 'message', id, 'ignored_opted_out'); return; }
  if (contact.handoff_at) await saveContact(db, wa, { last_inbound_at: inboundAt, closed_at: null });
  // An advisor who took over from the back-office keeps the conversation until they hand it back (only STOP passes).
  if (contact.handoff_at && (contact.handoff_by || !(input && /^\s*(menu|start)\s*$/i.test(input))) && turn.action !== 'optout') { await finishEvent(db, 'message', id, 'handoff_pending'); return; }

  // Only an explicit DJELI request (or its unexpired mode) can reach the model.
  if (input && turn.action === 'ai') {
    const question = turn.replies[0] ?? input;
    const { parseCountry, countryMentioned, countryFromWa } = await import('./whatsappBot');
    // Country is inferred (named in the message, remembered, or the number's calling code), never asked by default.
    const country = turn.state.country ?? parseCountry(question) ?? countryMentioned(question) ?? countryFromWa(wa, await dialCodes());
    if (!country) {
      turn = { ...turn, replies: ['Pour te répondre selon la bonne loi, écris le nom de ton pays avec ta question (par exemple : « Créer une SARL en Côte d’Ivoire »).'] };
    } else {
      const { data: generation, error: generationError } = await db.from('whatsapp_events').select('outcome').eq('kind', 'message').eq('external_id', id).maybeSingle();
      if (generationError) throw new Error(`whatsapp generation read failed: ${generationError.code}`);
      let answer = (await import('./whatsappOfficial')).toOfficial('La réponse précédente n’a pas pu être conservée. Renvoie ta question pour demander une nouvelle réponse à Djeli IA.', readTransaction(turn.state).lang);
      if (generation?.outcome !== 'djeli_started') {
        const { error: markError } = await db.from('whatsapp_events').update({ outcome: 'djeli_started' }).eq('kind', 'message').eq('external_id', id);
        if (markError) throw new Error(`whatsapp generation claim failed: ${markError.code}`);
        const { answerWhatsAppDjeli } = await import('./whatsappDjeli.server');
        const { readMemory, memoryMessages } = await import('./whatsappMemory');
        answer = await answerWhatsAppDjeli(db, contact.user_id, country, question, id, memoryMessages(readMemory(normalizeState(contact).answers)), readTransaction(turn.state).lang, readTransaction(turn.state).trad);
      }
      // Persist before contact updates. A crash during inference is not automatically billed again.
      const { queueReply } = await import('./whatsappReplies.server');
      await queueReply(db, id, wa, heardPrefix + answer, inboundAt);
      const { writeMemory, carryMemory } = await import('./whatsappMemory');
      // Remember the exchange only when Djeli actually answered a linked account.
      const kept = carryMemory(normalizeState(contact).answers, turn.state.answers, true);
      turn = { ...turn, state: { ...turn.state, country, answers: contact.user_id ? writeMemory(kept, question, answer) : kept }, replies: [answer] };
    }
  }

  const replies = [...turn.replies];
  const { carryMemory, MEMORY_KEY } = await import('./whatsappMemory');
  const answers = MEMORY_KEY in turn.state.answers ? turn.state.answers : carryMemory(normalizeState(contact).answers, turn.state.answers, turn.action !== 'optout');
  const patch: Record<string, unknown> = { step: turn.state.step, country: turn.state.country, answers, handoff_at: null, handoff_by: null, closed_at: null, last_inbound_at: inboundAt };
  if (turn.action === 'optout') patch['opted_out_at'] = new Date().toISOString();
  if (turn.action === 'optin') patch['opted_out_at'] = null;
  if (turn.action === 'link' && turn.linkCode) replies.push(await linkAccount(db, contact, turn.linkCode));
  if (turn.action === 'pay' && contact.user_id) {
    const { readWaDraft, WA_DRAFT_KEY } = await import('./whatsappNative');
    const draft = readWaDraft(answers);
    const product = String(draft?.values['product'] ?? '');
    if (draft && draft.userId === contact.user_id && draft.businessId && ['FORMALISATION', 'TPE', 'PME', 'UPGRADE'].includes(product)) {
      const { startSankofaPayment } = await import('./paymentStart.server');
      // No admin privilege through WhatsApp: the role check answers "not admin".
      const noAdmin = { rpc: async () => ({ data: false, error: null }) };
      const res = await startSankofaPayment(noAdmin as never, contact.user_id, { product: product as 'TPE', businessId: draft.businessId, requestId: draft.id }).catch(() => ({ ok: false as const, message: 'Paiement impossible pour le moment. Rien n’a été payé.' }));
      if (res.ok) { delete answers[WA_DRAFT_KEY]; replies.push(`Ton paiement sécurisé est prêt. Le montant est fixé par SANKOFA ONE ; valide-le avec ton code Mobile Money sur la page du prestataire :\n${res.url}\nTu recevras la confirmation ici dès que le paiement est reçu.`); }
      else replies.push(`${res.message}\nÉcris MENU pour revenir.`);
    }
  }
  if (turn.action === 'pin' && contact.user_id && turn.pin) {
    // Mask the code in the stored conversation before anything else.
    const { error: maskErr } = await db.from('whatsapp_messages').update({ body: '[code secret masqué]' }).eq('meta_message_id', id).eq('direction', 'in');
    if (maskErr) throw new Error(`whatsapp pin mask failed: ${maskErr.code}`);
    const { runPinnedAction } = await import('./whatsappSecure.server');
    const out = await runPinnedAction(db, contact.user_id, answers, turn.pin, publicBaseUrl());
    if (out.clear) { const { WA_DRAFT_KEY } = await import('./whatsappNative'); delete answers[WA_DRAFT_KEY]; }
    replies.push(out.reply);
    turn.privateLog = true; // lien de signature personnel ou référence fiscale : jamais recopiés au back-office
  }
  if (turn.action === 'census') {
    const { SELF_CENSUS_KEY } = await import('./whatsappTransaction');
    const { normalizeSelfCensus, selfCensusError } = await import('./selfCensus');
    let v = null; try { v = normalizeSelfCensus(JSON.parse(answers[SELF_CENSUS_KEY] ?? '{}')); } catch { v = null; }
    delete answers[SELF_CENSUS_KEY];
    if (v && !selfCensusError(v)) { const { saveSelfCensus } = await import('./selfCensus.server'); await saveSelfCensus(db, { userId: contact.user_id, waId: wa }, v, 'WHATSAPP'); }
  }
  if (turn.action === 'track') replies.push(await trackFor(db, contact.user_id));
  if (turn.action === 'offers' || turn.action === 'promo' || turn.action === 'paystatus') {
    const { waCatalogueReply } = await import('./whatsappCatalogue.server');
    replies.push(...await waCatalogueReply(db, turn, contact.user_id, publicBaseUrl()));
  }
  if (turn.action === 'handoff') {
    await notifyAdvisors(db, wa, Boolean(contact.user_id));
    patch['handoff_at'] = new Date().toISOString();
    replies.push('Un conseiller Legalis Africa va te répondre ici, aux heures ouvrables. Tant qu’il n’a pas pris la conversation, MENU te ramène à l’assistant.');
  }
  if (turn.action === 'link') {
    // linkAccount already cleared old-account answers. Do not restore them from the pre-link turn below.
    const { WA_DRAFT_KEY } = await import('./whatsappNative');
    delete (patch['answers'] as Record<string, string>)[WA_DRAFT_KEY];
  }
  // Fixed sentences in the official language chosen, then, when asked, the traditional language under each of them.
  const { lang, trad } = readTransaction({ ...turn.state, answers });
  const { toOfficial } = await import('./whatsappOfficial');
  let body = heardPrefix + toOfficial(replies.filter(Boolean).join('\n\n'), lang);
  if (trad && body) {
    const { readTradRows } = await import('./whatsappTrad.server');
    const { addTradLines, tradPreparing } = await import('./whatsappTrad');
    const rows = await readTradRows(db, trad, lang).catch(e => { console.error('whatsapp trad', (e as Error).message); return null; });
    body = rows ? addTradLines(body, rows, lang) : `${body}\n\n${tradPreparing(lang)}`;
  }
  body = simpleWaText(body);
  // Remember which message is on screen (its buttons stay valid) ; an old tap leaves the current one in place.
  const kept = patch['answers'] as Record<string, string>;
  if (!stale && body) kept[SCREEN_KEY] = waScreenKey(`${id.slice(0, 200)}\n${waSentText(turn.action === 'ai' ? heardPrefix + (turn.replies[0] ?? '') : body)}`);
  const banner = turn.banner && !stale && publicBaseUrl().startsWith('https://') ? bannerToSend(turn.banner, lang, readTransaction({ ...turn.state, answers }).light === true, kept['_banners'] ?? '') : null;
  if (banner) kept['_banners'] = banner.seen;
  await saveContact(db, wa, patch);
  // The reply is stored in the outbox before the turn is marked processed: a retry never re-applies the turn,
  // and a failed send is retried from the outbox instead of being lost.
  const { queueReply, sendQueuedReply } = await import('./whatsappReplies.server');
  if (body) {
    try { await queueReply(db, id, wa, body, inboundAt, turn.privateLog ? '[chiffres privés envoyés au téléphone]' : undefined); }
    catch (e) {
      // La réponse n'a pas pu être gardée : la conversation revient où elle était, pour que la reprise rejoue ce message
      // (les écritures ont une référence unique, elles ne se font pas deux fois).
      if (turn.action !== 'link') await saveContact(db, wa, { step: contact.step, country: contact.country, answers: contact.answers, handoff_at: contact.handoff_at, handoff_by: contact.handoff_by });
      throw e;
    }
  }
  await finishEvent(db, 'message', id, body ? 'reply_queued' : 'no_reply');
  if (!body) return;
  // The banner is a bonus: its failure never delays or blocks the text answer.
  if (banner) await waPostMessage({ messaging_product: 'whatsapp', recipient_type: 'individual', to: wa, type: 'image', image: { link: `${publicBaseUrl()}${banner.path}` } }).catch(() => null);
  const [status] = await Promise.all([sendQueuedReply(db, id, sendWhatsAppReply).catch(() => 'retry_later'), markWhatsAppRead(id)]);
  await finishEvent(db, 'message', id, status === 'SENT' ? 'replied' : 'reply_not_sent', status === 'SENT' ? null : status).catch(() => {});
}

type WebhookPayload = { object?: unknown; entry?: { changes?: { field?: unknown; value?: { metadata?: { phone_number_id?: unknown }; messages?: IncomingMessage[]; statuses?: { id?: unknown; status?: unknown; errors?: { code?: unknown }[] }[]; errors?: { code?: unknown }[] } }[] }[] };

/** Delivery status of a security-code message: informative only, it never validates a code. */
async function trackOtpDelivery(db: Db, messageId: string, status: string, errorCode: string | null): Promise<void> {
  const { nextDeliveryStatus } = await import('./authOtp');
  let table = 'auth_challenges';
  let { data: ch, error } = await db.from(table).select('id,delivery_status,country').eq('provider_message_id', messageId.slice(0, 200)).maybeSingle();
  if (!error && !ch) { table = 'wa_login_challenges'; ({ data: ch, error } = await db.from(table).select('id,delivery_status,country').eq('provider_message_id', messageId.slice(0, 200)).maybeSingle()); }
  if (error) throw new Error(`otp status lookup failed: ${error.code}`);
  if (!ch) return; // not a security code
  const next = nextDeliveryStatus(ch.delivery_status, status);
  if (next === ch.delivery_status) return;
  const { error: upd } = await db.from(table).update({ delivery_status: next, ...(next === 'failed' ? { delivery_error: errorCode } : {}) }).eq('id', ch.id);
  if (upd) throw new Error(`otp status update failed: ${upd.code}`);
  const reached = (s: string) => s === 'delivered' || s === 'read';
  const field = next === 'failed' ? 'failed' : reached(next) && !reached(ch.delivery_status) ? 'delivered' : null;
  if (field) await db.rpc('bump_message_usage', { p_country: ch.country ?? '??', p_provider: 'whatsapp', p_category: 'authentication', p_field: field });
}

/** A status can arrive before the security-code message id is saved: replays logged statuses once it exists. */
export async function reconcileOtpStatuses(db: Db, messageId: string): Promise<void> {
  const { data, error } = await db.from('whatsapp_events').select('external_id').eq('kind', 'status').like('external_id', `${messageId.replace(/[%_]/g, '')}:%`).limit(10);
  if (error) { console.error('otp early statuses', error.code); return; } // a later status updates the code
  for (const e of (data ?? []) as { external_id: string }[]) {
    const status = e.external_id.split(':').pop() ?? '';
    try { await trackOtpDelivery(db, messageId, status, null); } catch { /* informative only; a later status retries */ }
  }
}

/** Processes one verified Meta delivery. Throws on database failures so Meta retries the delivery. */
export async function processWebhook(db: Db, payload: WebhookPayload): Promise<void> {
  if (payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) return;
  const ownPhone = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  for (const entry of payload.entry.slice(0, 20)) {
    for (const change of (entry.changes ?? []).slice(0, 20)) {
      if (change.field !== 'messages' || !change.value) continue;
      const v = change.value;
      if (ownPhone && v.metadata?.phone_number_id !== ownPhone) continue;
      for (const m of (v.messages ?? []).slice(0, 50)) await handleMessage(db, m);
      for (const s of (v.statuses ?? []).slice(0, 100)) {
        if (typeof s.id !== 'string' || typeof s.status !== 'string') continue;
        const key = `${s.id}:${s.status}`;
        if (await claimEvent(db, 'status', key, s.status)) {
          await trackOtpDelivery(db, s.id, s.status, s.errors?.[0]?.code != null ? String(s.errors[0].code) : null);
          { const { applyAlertStatus } = await import('./notify.server'); await applyAlertStatus(db, s.id, s.status); }
          { const { applyReplyStatus } = await import('./whatsappReplies.server'); await applyReplyStatus(db, s.id, s.status); }
          await finishEvent(db, 'status', key, 'logged', s.errors?.[0]?.code != null ? String(s.errors[0].code) : null);
        }
      }
      for (const e of (v.errors ?? []).slice(0, 20)) {
        const key = `${String(e.code ?? 'unknown')}:${new Date().toISOString().slice(0, 13)}`;
        if (await claimEvent(db, 'error', key, 'account_error')) await finishEvent(db, 'error', key, 'logged', String(e.code ?? ''));
      }
    }
  }
}

// ——— Real connection checks (admin panel and /whatsapp). Values are never returned, only Meta's answers. ———
type GraphAnswer = { ok: true; json: Record<string, unknown> } | { ok: false; code: string };

async function waGet(target: 'phone' | 'templates' | 'subscribed', query: Record<string, string>): Promise<GraphAnswer> {
  const ep = waEndpoint(target, query);
  if (!ep) return { ok: false, code: 'NOT_CONFIGURED' };
  try {
    const res = await fetch(ep.url, { headers: ep.headers, signal: AbortSignal.timeout(8000) });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try { json = JSON.parse(text) as Record<string, unknown>; } catch { /* non-JSON */ }
    if (!res.ok) return { ok: false, code: waErrorCode(res.status, text) };
    return { ok: true, json };
  } catch { return { ok: false, code: 'NETWORK' }; }
}

const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 80) : '');

export async function readPhoneNumber(): Promise<import('./whatsappReadiness').WaFacts['phone']> {
  const mode = waMode();
  if (!mode) return null;
  const base = 'display_phone_number,verified_name,quality_rating,code_verification_status,platform_type,name_status';
  const extra = mode === 'gateway' ? ',is_on_biz_app' : '';
  let a = await waGet('phone', { fields: `${base},status${extra}` });
  if (!a.ok && a.code.includes('_100')) a = await waGet('phone', { fields: `${base}${extra}` }); // field unknown on this version
  if (!a.ok) return a;
  const j = a.json;
  return { ok: true, displayNumber: str(j['display_phone_number']), verifiedName: str(j['verified_name']), platformType: str(j['platform_type']), status: str(j['status']), codeVerification: str(j['code_verification_status']), quality: str(j['quality_rating']), nameStatus: str(j['name_status']), onBusinessApp: j['is_on_biz_app'] === true };
}

let liveCache: { at: number; connected: boolean; display: string } | null = null;
/** Live Meta answer cached 10 minutes per worker: drives the public wa.me entry. */
export async function liveWhatsappStatus(): Promise<{ connected: boolean; display: string }> {
  if (!whatsappConfigured()) return { connected: false, display: '' };
  if (liveCache && Date.now() - liveCache.at < 10 * 60_000) return liveCache;
  const { waConnected, WA_SECRET_NAMES } = await import('./whatsappReadiness');
  const phone = await readPhoneNumber();
  const secrets = Object.fromEntries(WA_SECRET_NAMES.map(n => [n, Boolean(process.env[n])])) as Record<(typeof WA_SECRET_NAMES)[number], boolean>;
  const connected = waConnected({ mode: waMode(), secrets, phone });
  liveCache = { at: Date.now(), connected, display: phone?.ok ? phone.displayNumber : '' };
  return liveCache;
}

/** Collects every fact the admin checklist needs, by calling Meta and our own published webhook. */
export async function collectWhatsappFacts(db: Db): Promise<import('./whatsappReadiness').WaFacts> {
  const { WA_SECRET_NAMES } = await import('./whatsappReadiness');
  const { ALERT_TYPES, templateName } = await import('./whatsappAlerts');
  const secrets = Object.fromEntries(WA_SECRET_NAMES.map(n => [n, Boolean(process.env[n])])) as Record<(typeof WA_SECRET_NAMES)[number], boolean>;
  const waba = process.env['WABA_ID'] ?? '';
  const mode = waMode();
  const verify = mode === 'meta' ? process.env['WHATSAPP_VERIFY_TOKEN'] : undefined;
  const challenge = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  const [phone, deliveries, replies, webhookChallenge] = await Promise.all([
    readPhoneNumber(),
    db.from('whatsapp_webhook_events').select('received_at').order('received_at', { ascending: false }).limit(1),
    db.from('whatsapp_events').select('processed_at').eq('kind', 'message').eq('outcome', 'replied').order('processed_at', { ascending: false }).limit(1),
    verify ? (async () => {
      try {
        const url = `${publicBaseUrl()}/api/public/whatsapp/webhook?${new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.verify_token': verify, 'hub.challenge': challenge })}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        const body = (await res.text()).trim();
        return { ok: res.ok && body === challenge, code: res.ok ? (body === challenge ? 'OK' : 'BODY_MISMATCH') : `HTTP_${res.status}` };
      } catch { return { ok: false, code: 'NETWORK' }; }
    })() : Promise.resolve(null),
  ]);
  let subscribedApps: import('./whatsappReadiness').WaFacts['subscribedApps'] = null;
  let templates: import('./whatsappReadiness').WaFacts['templates'] = null;
  if (phone?.ok && mode === 'gateway') {
    const tpls = await waGet('templates', { fields: 'name,status,language', limit: '200' });
    templates = tpls.ok ? { ok: true, list: (Array.isArray(tpls.json['data']) ? tpls.json['data'] as Record<string, unknown>[] : []).map(t => ({ name: str(t['name']), status: str(t['status']), language: str(t['language']) })) } : tpls;
  } else if (phone?.ok && waba) {
    if (!/^[0-9]{5,30}$/.test(waba)) { subscribedApps = { ok: false, code: 'INVALID_WABA_ID' }; templates = { ok: false, code: 'INVALID_WABA_ID' }; }
    else {
      const [subs, tpls] = await Promise.all([waGet('subscribed', {}), waGet('templates', { fields: 'name,status,language', limit: '200' })]);
      subscribedApps = subs.ok ? { ok: true, count: Array.isArray(subs.json['data']) ? (subs.json['data'] as unknown[]).length : 0 } : subs;
      templates = tpls.ok ? { ok: true, list: (Array.isArray(tpls.json['data']) ? tpls.json['data'] as Record<string, unknown>[] : []).map(t => ({ name: str(t['name']), status: str(t['status']), language: str(t['language']) })) } : tpls;
    }
  }
  // Une lecture ratée ne doit pas faire croire qu'aucun message n'est arrivé.
  if (deliveries.error || replies.error) throw new Error('Lecture du journal WhatsApp impossible. Réessaie.');
  const lastDelivery = (deliveries.data?.[0] as { received_at?: string } | undefined)?.received_at ?? null;
  return {
    mode, secrets, phone, subscribedApps, templates, webhookChallenge,
    lastDeliveryAt: lastDelivery,
    lastReplyAt: replies.data?.[0]?.processed_at ?? null,
    authTemplateName: (process.env['WHATSAPP_AUTH_TEMPLATE_NAME'] ?? '').slice(0, 80),
    alertTemplateNames: ALERT_TYPES.map(t => templateName(t)),
  };
}
