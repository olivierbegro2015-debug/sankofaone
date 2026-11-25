// Server-only SMS sending through the Twilio connector, and the second-factor session check.
import type { SupabaseClient } from '@supabase/supabase-js';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/twilio';
let cachedFrom: string | undefined;

export const smsServiceReady = () => Boolean(process.env['LOVABLE_API_KEY'] && process.env['TWILIO_API_KEY']);

function headers() {
  const lovable = process.env['LOVABLE_API_KEY'];
  const twilio = process.env['TWILIO_API_KEY'];
  if (!lovable || !twilio) throw new Error('SMS_NOT_CONFIGURED');
  return { Authorization: `Bearer ${lovable}`, 'X-Connection-Api-Key': twilio };
}

async function senderNumber(): Promise<string> {
  const configured = process.env['TWILIO_FROM_NUMBER'];
  if (configured) return configured;
  if (cachedFrom) return cachedFrom;
  const res = await fetch(`${GATEWAY_URL}/IncomingPhoneNumbers.json?PageSize=20`, { headers: headers() });
  if (!res.ok) { const body = await res.text(); console.error(`Twilio numbers [${res.status}]: ${body}`); throw new Error('SMS_SEND_FAILED'); }
  const data = await res.json() as { incoming_phone_numbers?: { phone_number: string; capabilities?: { sms?: boolean } }[] };
  const n = data.incoming_phone_numbers?.find(x => x.capabilities?.sms !== false)?.phone_number;
  if (!n) throw new Error('SMS_NO_SENDER');
  cachedFrom = n;
  return n;
}

export async function sendSms(to: string, body: string): Promise<void> {
  const from = await senderNumber();
  const res = await fetch(`${GATEWAY_URL}/Messages.json`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  if (!res.ok) { const text = await res.text(); console.error(`Twilio send [${res.status}]: ${text}`); throw new Error('SMS_SEND_FAILED'); }
}

/** True when the user has an active SMS second factor and the current session has not passed it yet. */
export async function smsStepMissing(admin: SupabaseClient<any>, userId: string, sessionId: string | undefined): Promise<boolean> {
  const { data: factor, error: fErr } = await admin.from('sms_second_factors').select('enabled').eq('user_id', userId).maybeSingle();
  if (fErr) return true; // unreadable: never skip the second step
  if (!factor?.enabled) return false;
  if (!sessionId) return true;
  const { data: verified, error: vErr } = await admin.from('sms_verified_sessions').select('session_id').eq('session_id', sessionId).eq('user_id', userId).maybeSingle();
  return Boolean(vErr) || !verified;
}

export async function hashCode(id: string, code: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${id}:${code}`));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function randomCode(length: number): string {
  const out: string[] = [];
  const buf = new Uint32Array(length * 2);
  while (out.length < length) {
    crypto.getRandomValues(buf);
    for (const v of buf) { if (v < 4_294_967_290) out.push(String(v % 10)); if (out.length === length) break; }
  }
  return out.join('');
}
