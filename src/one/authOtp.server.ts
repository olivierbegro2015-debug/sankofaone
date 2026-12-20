// Server-only WhatsApp security codes: provider (approved Meta authentication template), settings,
// second-step session check and pseudonymised security journal. Codes are never stored or logged in clear.
import type { SupabaseClient } from '@supabase/supabase-js';
import { CHANNEL_DEFAULTS, type ChannelSettings } from './authOtp';
import { sha256Hex } from './whatsapp.server';
import { waErrorCode, waMode, waPostMessage } from './whatsappTransport.server';

type Db = SupabaseClient<any>;

/** Secrets needed to send codes: the WhatsApp channel ones plus an approved authentication template. */
export function whatsappOtpConfigured(): boolean {
  return Boolean(waMode() && process.env['WHATSAPP_AUTH_TEMPLATE_NAME']);
}

export async function loadChannelSettings(db: Db): Promise<ChannelSettings> {
  const { data, error } = await db.from('auth_channel_settings').select('*').eq('channel', 'whatsapp').maybeSingle();
  // Ne jamais montrer (ni réenregistrer) les réglages par défaut à la place des vrais.
  if (error) throw new Error('Lecture des réglages impossible. Réessaie.');
  if (!data) return CHANNEL_DEFAULTS;
  return { enabled: data.enabled, countries: data.countries ?? [], codeTtlSeconds: data.code_ttl_seconds, maxAttempts: data.max_attempts, monthlyMessageCap: data.monthly_message_cap, testMode: data.test_mode, testNumbers: data.test_numbers ?? [] };
}

export async function sentThisMonth(db: Db): Promise<number> {
  const period = new Date().toISOString().slice(0, 7) + '-01';
  const { data, error } = await db.from('message_usage').select('sent').eq('period', period).eq('provider', 'whatsapp').eq('category', 'authentication');
  // Une lecture ratée ne doit pas compter 0 et dépasser le plafond mensuel.
  if (error) throw new Error('Lecture du compteur impossible. Réessaie.');
  return (data ?? []).reduce((n: number, r: { sent: number }) => n + r.sent, 0);
}

export const phoneHash = (e164: string) => sha256Hex(`wa-phone:${e164}`);
export const ipHash = (ip: string) => sha256Hex(`ip:${ip}`);
export const otpHash = (challengeId: string, code: string) => sha256Hex(`otp:${challengeId}:${code}`);

type SendOutcome = { ok: true; messageId: string } | { ok: false; code: string };

/** Sends the code through the approved authentication template (body variable + copy-code button). */
export async function sendWhatsAppOtp(toE164: string, code: string, lang: string): Promise<SendOutcome> {
  const template = process.env['WHATSAPP_AUTH_TEMPLATE_NAME'];
  if (!waMode() || !template) return { ok: false, code: 'NOT_CONFIGURED' };
  const to = toE164.replace(/\D/g, '');
  if (!/^[0-9]{8,15}$/.test(to) || !/^[a-z0-9_]{1,512}$/.test(template)) return { ok: false, code: 'INVALID_CONFIG' };
  // Template languages approved by Meta, e.g. "fr,en,pt_PT,ar"; the first one is the fallback.
  const languages = (process.env['WHATSAPP_AUTH_TEMPLATE_LANGUAGES'] ?? 'fr').split(',').map(s => s.trim()).filter(s => /^[a-z]{2}(_[A-Z]{2})?$/.test(s));
  const language = languages.find(l => l.split('_')[0] === lang) ?? languages[0] ?? 'fr';
  try {
    const res = await waPostMessage({
        messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'template',
        template: { name: template, language: { code: language }, components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
        ] },
    });
    if (!res) return { ok: false, code: 'NOT_CONFIGURED' };
    const text = await res.text();
    if (!res.ok) {
      const err = waErrorCode(res.status, text);
      console.error(`WhatsApp OTP send failed [${err}]`); // body may echo the recipient: not logged
      return { ok: false, code: err };
    }
    const id = (JSON.parse(text) as { messages?: { id?: string }[] }).messages?.[0]?.id;
    return typeof id === 'string' ? { ok: true, messageId: id.slice(0, 200) } : { ok: false, code: 'NO_MESSAGE_ID' };
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
}

/** La vérification du second facteur n'a pas pu se faire (base indisponible) : l'accès est refusé, jamais accordé. */
export class SecondStepUnavailable extends Error {
  constructor() { super('Vérification de sécurité momentanément impossible. Réessaie dans un instant.'); }
}

/** True when the account has an active WhatsApp second factor and this session has not passed it (SMS codes are no longer offered).
 *  Fails closed: a failed lookup throws SecondStepUnavailable instead of being read as « no factor ». */
export async function secondStepMissing(db: Db, userId: string, sessionId: string | undefined): Promise<boolean> {
  // Both lookups run together: one round trip instead of two on every request.
  const [factor, session] = await Promise.all([
    db.from('auth_factors').select('id').eq('user_id', userId).eq('kind', 'whatsapp').eq('status', 'active').maybeSingle(),
    sessionId ? db.from('sms_verified_sessions').select('session_id').eq('session_id', sessionId).eq('user_id', userId).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  if (factor.error || session.error) { console.error('second step lookup failed'); throw new SecondStepUnavailable(); }
  if (!factor.data) return false;
  if (!sessionId) return true;
  return !session.data;
}

/** C01.01 : vrai quand l'interrupteur exige un second code et que ce compte n'en a aucun d'actif.
 *  Une lecture ratée lève SecondStepUnavailable : l'accès est refusé, jamais accordé. */
export async function staffSecondCodeMissing(db: Db, userId: string): Promise<boolean> {
  const { switchOn } = await import('./switches.server');
  if (!(await switchOn(db, 'staff_second_code_required'))) return false;
  const { data, error } = await db.from('auth_factors').select('id').eq('user_id', userId).eq('status', 'active').limit(1);
  if (error) { console.error('staff second code lookup failed'); throw new SecondStepUnavailable(); }
  return !data?.length;
}

/** Pseudonymised security journal: no code, no full number, no message content. */
export async function securityEvent(db: Db, e: { userId?: string | null; subject?: string; event: string; result: 'ok' | 'refused' | 'failed'; error?: string; flags?: Record<string, unknown> }) {
  const { error } = await db.from('auth_security_events').insert({ user_id: e.userId ?? null, subject_hash: e.subject ? (await sha256Hex(`subject:${e.subject}`)).slice(0, 32) : null, event: e.event.slice(0, 40), result: e.result, error_category: e.error?.slice(0, 60) ?? null, flags: e.flags ?? {} });
  if (error) console.error('security event insert', error.code);
}

/** Daily retention: sent codes after 30 days, security journal after 12 months (see DATA_REGISTER in privacy.ts). */
export async function purgeSecurityData(db: Db): Promise<{ purged: boolean; failed: string[] }> {
  const days = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  const failed: string[] = [];
  for (const [table, before] of [['auth_challenges', days(30)], ['passkey_challenges', days(30)], ['sms_codes', days(30)], ['whatsapp_link_codes', days(30)], ['wa_login_challenges', days(30)], ['email_login_challenges', days(30)], ['auth_security_events', days(365)], ['ai_usage', days(90)], ['whatsapp_alert_outbox', days(90)], ['ai_interactions', days(180)], ['whatsapp_voice_messages', days(30)]] as const) {
    const { error } = table === 'ai_usage' ? await db.from(table).delete().lt('day', before.slice(0, 10)) : await db.from(table).delete().lt('created_at', before);
    if (error) { console.error(`purge ${table} failed: ${error.code}`); failed.push(table); }
  }
  // WhatsApp replies (including the understood text of a voice note) and processed inbound messages: 90 days.
  const { error: outboxErr } = await db.from('whatsapp_reply_outbox').delete().lt('created_at', days(90));
  if (outboxErr) { console.error(`purge whatsapp_reply_outbox failed: ${outboxErr.code}`); failed.push('whatsapp_reply_outbox'); }
  const { error: inboxErr } = await db.from('whatsapp_webhook_events').delete().lt('received_at', days(90)).not('processed_at', 'is', null);
  if (inboxErr) { console.error(`purge whatsapp_webhook_events failed: ${inboxErr.code}`); failed.push('whatsapp_webhook_events'); }
  // Files of the purged history are removed first, so no file outlives its message.
  // Page by page (1000 rows per request): the messages are deleted only when every one of their files is gone.
  let fErr: { code?: string } | null = null;
  for (let after = '', page = 0; page < 200 && !fErr && !failed.includes('whatsapp_media'); page++) {
    const { data: oldFiles, error } = await db.from('whatsapp_messages').select('storage_path').lt('created_at', days(90)).not('storage_path', 'is', null).gt('storage_path', after).order('storage_path').limit(1000);
    if (error) { fErr = error; break; }
    if (!oldFiles?.length) break;
    const paths = oldFiles.map((f: { storage_path: string }) => f.storage_path);
    const { error: rmErr } = await db.storage.from('whatsapp-media').remove(paths);
    if (rmErr) { console.error('purge whatsapp files failed'); failed.push('whatsapp_media'); }
    after = paths[paths.length - 1] ?? after;
    if (oldFiles.length < 1000) break;
    if (page === 199) failed.push('whatsapp_media');
  }
  if (fErr) { console.error(`purge whatsapp files read failed: ${fErr.code}`); failed.push('whatsapp_media'); }
  const { error: histErr } = fErr || failed.includes('whatsapp_media') ? { error: null } : await db.from('whatsapp_messages').delete().lt('created_at', days(90));
  if (histErr) { console.error(`purge whatsapp_messages failed: ${histErr.code}`); failed.push('whatsapp_messages'); }
  // Short Djeli conversation memory held on the contact row: erased with the 90-day text retention.
  const { error: memErr } = await db.from('whatsapp_contacts').update({ answers: {} }).lt('last_inbound_at', days(90));
  if (memErr) { console.error(`purge whatsapp_contacts memory failed: ${memErr.code}`); failed.push('whatsapp_contacts'); }
  return { purged: failed.length === 0, failed };
}
