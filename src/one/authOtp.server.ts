// Server-only WhatsApp security codes: provider (approved Meta authentication template), settings,
// second-step session check and pseudonymised security journal. Codes are never stored or logged in clear.
import type { SupabaseClient } from '@supabase/supabase-js';
import { CHANNEL_DEFAULTS, type ChannelSettings } from './authOtp';
import { sha256Hex } from './whatsapp.server';

type Db = SupabaseClient<any>;
const DEFAULT_GRAPH_VERSION = 'v25.0';

/** Secrets needed to send codes: the WhatsApp channel ones plus an approved authentication template. */
export function whatsappOtpConfigured(): boolean {
  return Boolean(process.env['WHATSAPP_ACCESS_TOKEN'] && process.env['WHATSAPP_PHONE_NUMBER_ID'] && process.env['WHATSAPP_AUTH_TEMPLATE_NAME']);
}

export async function loadChannelSettings(db: Db): Promise<ChannelSettings> {
  const { data } = await db.from('auth_channel_settings').select('*').eq('channel', 'whatsapp').maybeSingle();
  if (!data) return CHANNEL_DEFAULTS;
  return { enabled: data.enabled, countries: data.countries ?? [], codeTtlSeconds: data.code_ttl_seconds, maxAttempts: data.max_attempts, monthlyMessageCap: data.monthly_message_cap, testMode: data.test_mode, testNumbers: data.test_numbers ?? [] };
}

export async function sentThisMonth(db: Db): Promise<number> {
  const period = new Date().toISOString().slice(0, 7) + '-01';
  const { data } = await db.from('message_usage').select('sent').eq('period', period).eq('provider', 'whatsapp').eq('category', 'authentication');
  return (data ?? []).reduce((n: number, r: { sent: number }) => n + r.sent, 0);
}

export const phoneHash = (e164: string) => sha256Hex(`wa-phone:${e164}`);
export const ipHash = (ip: string) => sha256Hex(`ip:${ip}`);
export const otpHash = (challengeId: string, code: string) => sha256Hex(`otp:${challengeId}:${code}`);

type SendOutcome = { ok: true; messageId: string } | { ok: false; code: string };

/** Sends the code through the approved authentication template (body variable + copy-code button). */
export async function sendWhatsAppOtp(toE164: string, code: string, lang: string): Promise<SendOutcome> {
  const token = process.env['WHATSAPP_ACCESS_TOKEN'];
  const phoneId = process.env['WHATSAPP_PHONE_NUMBER_ID'];
  const template = process.env['WHATSAPP_AUTH_TEMPLATE_NAME'];
  if (!token || !phoneId || !template) return { ok: false, code: 'NOT_CONFIGURED' };
  const to = toE164.replace(/\D/g, '');
  if (!/^[0-9]{8,15}$/.test(to) || !/^[0-9]{5,30}$/.test(phoneId) || !/^[a-z0-9_]{1,512}$/.test(template)) return { ok: false, code: 'INVALID_CONFIG' };
  // Template languages approved by Meta, e.g. "fr,en,pt_PT,ar"; the first one is the fallback.
  const languages = (process.env['WHATSAPP_AUTH_TEMPLATE_LANGUAGES'] ?? 'fr').split(',').map(s => s.trim()).filter(s => /^[a-z]{2}(_[A-Z]{2})?$/.test(s));
  const language = languages.find(l => l.split('_')[0] === lang) ?? languages[0] ?? 'fr';
  const version = /^v\d{1,3}\.\d$/.test(process.env['WHATSAPP_GRAPH_VERSION'] ?? '') ? process.env['WHATSAPP_GRAPH_VERSION']! : DEFAULT_GRAPH_VERSION;
  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'template',
        template: { name: template, language: { code: language }, components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
        ] },
      }),
    });
    const text = await res.text();
    if (!res.ok) {
      let err = `HTTP_${res.status}`;
      try { const e = (JSON.parse(text) as { error?: { code?: number } }).error; if (e?.code) err += `_${e.code}`; } catch { /* keep HTTP code */ }
      console.error(`WhatsApp OTP send failed [${err}]`); // body may echo the recipient: not logged
      return { ok: false, code: err };
    }
    const id = (JSON.parse(text) as { messages?: { id?: string }[] }).messages?.[0]?.id;
    return typeof id === 'string' ? { ok: true, messageId: id.slice(0, 200) } : { ok: false, code: 'NO_MESSAGE_ID' };
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
}

/** True when the account has an active WhatsApp second factor and this session has not passed it (SMS codes are no longer offered). */
export async function secondStepMissing(db: Db, userId: string, sessionId: string | undefined): Promise<boolean> {
  // Both lookups run together: one round trip instead of two on every request.
  const [{ data: wa }, verified] = await Promise.all([
    db.from('auth_factors').select('id').eq('user_id', userId).eq('kind', 'whatsapp').eq('status', 'active').maybeSingle(),
    sessionId ? db.from('sms_verified_sessions').select('session_id').eq('session_id', sessionId).eq('user_id', userId).maybeSingle().then(r => r.data) : Promise.resolve(null),
  ]);
  if (!wa) return false;
  if (!sessionId) return true;
  return !verified;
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
  for (const [table, before] of [['auth_challenges', days(30)], ['sms_codes', days(30)], ['whatsapp_link_codes', days(30)], ['wa_login_challenges', days(30)], ['email_login_challenges', days(30)], ['auth_security_events', days(365)], ['ai_usage', days(90)], ['whatsapp_alert_outbox', days(90)], ['ai_interactions', days(180)], ['whatsapp_voice_messages', days(30)]] as const) {
    const { error } = table === 'ai_usage' ? await db.from(table).delete().lt('day', before.slice(0, 10)) : await db.from(table).delete().lt('created_at', before);
    if (error) { console.error(`purge ${table} failed: ${error.code}`); failed.push(table); }
  }
  return { purged: failed.length === 0, failed };
}
