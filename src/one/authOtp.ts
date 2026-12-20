// Browser-safe rules for the WhatsApp security code (SANKOFA-ONE-AUTH-WA-001): code format, lifetime,
// sending limits, phone numbers per country and channel availability. The server applies the same rules.
import { maskPhone, normalizePhone } from './smsFactor';

export const OTP_LENGTH = 6;
export const OTP_DEFAULT_TTL_S = 300;
export const OTP_DEFAULT_MAX_ATTEMPTS = 5;
export const OTP_RESEND_DELAY_MS = 30_000;
export const OTP_WINDOW_MS = 15 * 60_000;
/** Lifetime of a 6-digit e-mail sign-in code. */
export const EMAIL_CODE_TTL_MS = 10 * 60_000;
/** Sends allowed per window: by account, by phone number, by network address. */
export const OTP_LIMITS = { user: 5, phone: 5, ip: 20 } as const;
/** After confirming the current number, the new number must be confirmed within this delay. */
export const CHANGE_NUMBER_WINDOW_MS = 10 * 60_000;

export type OtpOperation = 'enroll' | 'signin' | 'change_old' | 'change_new' | 'revoke';
export const isOtpCode = (code: string) => new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code);
export { maskPhone };

/** International dialling codes of the 54 countries. */
export const DIAL_CODES: Record<string, string> = {
  CI: '225', SN: '221', BJ: '229', TG: '228', BF: '226', ML: '223', NE: '227', GW: '245', CM: '237', GA: '241', CG: '242', CD: '243',
  CF: '236', TD: '235', GQ: '240', GN: '224', KM: '269', DZ: '213', AO: '244', BW: '267', BI: '257', CV: '238', DJ: '253', EG: '20',
  ER: '291', SZ: '268', ET: '251', GM: '220', GH: '233', KE: '254', LS: '266', LR: '231', LY: '218', MG: '261', MW: '265', MR: '222',
  MU: '230', MA: '212', MZ: '258', NA: '264', NG: '234', RW: '250', ST: '239', SC: '248', SL: '232', SO: '252', ZA: '27', SS: '211',
  SD: '249', TZ: '255', TN: '216', UG: '256', ZM: '260', ZW: '263',
};
/** Countries whose 10-digit national numbers keep their leading 0 after the country code. */
const KEEP_LEADING_ZERO = new Set(['CI', 'BJ']);

/** A number typed locally (« 07 07 12 34 56 ») or internationally, as E.164, or null. */
export function toE164(raw: string, country: string): string | null {
  const compact = raw.trim().replace(/[\s.\-()]/g, '');
  if (compact.startsWith('+') || compact.startsWith('00')) return normalizePhone(compact);
  const dial = DIAL_CODES[country];
  if (!dial || !/^\d{6,14}$/.test(compact)) return null;
  const national = KEEP_LEADING_ZERO.has(country) ? compact : compact.replace(/^0/, '');
  return normalizePhone(`+${dial}${national}`);
}

/** Country of an E.164 number, from the longest matching dialling code. */
export function countryOfPhone(e164: string): string | null {
  const digits = e164.replace(/\D/g, '');
  let best: string | null = null; let len = 0;
  for (const [code, dial] of Object.entries(DIAL_CODES)) if (digits.startsWith(dial) && dial.length > len) { best = code; len = dial.length; }
  return best;
}

export type ChannelSettings = { enabled: boolean; countries: string[]; codeTtlSeconds: number; maxAttempts: number; monthlyMessageCap: number; testMode: boolean; testNumbers: string[] };
export const CHANNEL_DEFAULTS: ChannelSettings = { enabled: false, countries: ['CI'], codeTtlSeconds: OTP_DEFAULT_TTL_S, maxAttempts: OTP_DEFAULT_MAX_ATTEMPTS, monthlyMessageCap: 2000, testMode: true, testNumbers: [] };

export type Unavailable = 'not_configured' | 'disabled' | 'country' | 'test_mode' | 'budget';
/** Cahier cybersécurité C06.03 : l'équipe est prévenue à 80 % du plafond mensuel de messages, puis au plafond. */
export function capLevel(sent: number, cap: number): 'OK' | 'ALERT_80' | 'ALERT_100' {
  if (cap <= 0) return 'ALERT_100';
  return sent >= cap ? 'ALERT_100' : sent >= cap * 0.8 ? 'ALERT_80' : 'OK';
}

/** Whether a WhatsApp code may be sent to this number now; never claims availability without configuration. */
/** `essential` (codes for an already active factor) ignores the monthly cap so nobody is locked out by the budget. */
export function whatsappAvailability(s: ChannelSettings, opts: { configured: boolean; phone: string; sentThisMonth: number; essential?: boolean }): { ok: true } | { ok: false; reason: Unavailable } {
  if (!opts.configured) return { ok: false, reason: 'not_configured' };
  if (!s.enabled) return { ok: false, reason: 'disabled' };
  const country = countryOfPhone(opts.phone);
  if (!country || !s.countries.includes(country)) return { ok: false, reason: 'country' };
  if (s.testMode && !s.testNumbers.includes(opts.phone)) return { ok: false, reason: 'test_mode' };
  if (!opts.essential && opts.sentThisMonth >= s.monthlyMessageCap) return { ok: false, reason: 'budget' };
  return { ok: true };
}

/** Sending limits over the recent sends (ms) by account, number and network address. */
export function otpSendAllowed(recent: { user: number[]; phone: number[]; ip: number[] }, now: number): { ok: true } | { ok: false; waitSeconds: number } {
  const inWin = (ts: number[]) => ts.filter(t => now - t < OTP_WINDOW_MS).sort((a, b) => b - a);
  const user = inWin(recent.user); const phone = inWin(recent.phone); const ip = inWin(recent.ip);
  const last = Math.max(user[0] ?? 0, phone[0] ?? 0);
  if (last && now - last < OTP_RESEND_DELAY_MS) return { ok: false, waitSeconds: Math.ceil((OTP_RESEND_DELAY_MS - (now - last)) / 1000) };
  for (const [list, cap] of [[user, OTP_LIMITS.user], [phone, OTP_LIMITS.phone], [ip, OTP_LIMITS.ip]] as const) {
    if (list.length >= cap) return { ok: false, waitSeconds: Math.ceil((OTP_WINDOW_MS - (now - list[cap - 1]!)) / 1000) };
  }
  return { ok: true };
}

/** Delivery states only move forward; « failed » is final. A status never verifies a code. */
const RANK: Record<string, number> = { pending: 0, accepted: 1, sent: 2, delivered: 3, read: 4 };
export function nextDeliveryStatus(current: string, incoming: string): string {
  if (current === 'failed') return current;
  if (incoming === 'failed') return 'failed';
  if (!(incoming in RANK)) return current;
  return (RANK[incoming] ?? 0) > (RANK[current] ?? 0) ? incoming : current;
}

/** Accounts created with a WhatsApp number only get an unreachable address under a reserved domain (RFC 2606). */
export const WA_EMAIL_DOMAIN = 'whatsapp.sankofa-one.invalid';
export const waEmail = (e164: string) => `wa-${e164.replace(/\D/g, '')}@${WA_EMAIL_DOMAIN}`;
export const isWaEmail = (email: string | null | undefined) => Boolean(email && email.toLowerCase().endsWith(`@${WA_EMAIL_DOMAIN}`));
