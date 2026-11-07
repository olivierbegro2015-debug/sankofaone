// Browser-safe rules for the SMS second factor (code length, lifetime, sending limits, phone format).
export const SMS_CODE_LENGTH = 6;
export const SMS_CODE_TTL_MS = 10 * 60 * 1000;
export const SMS_MAX_ATTEMPTS = 5;
export const SMS_MAX_SENDS_PER_WINDOW = 5;
export const SMS_SEND_WINDOW_MS = 15 * 60 * 1000;
export const SMS_RESEND_DELAY_MS = 30 * 1000;
export type SmsPurpose = 'enroll' | 'signin' | 'disable';

/** Normalizes a phone number to E.164 (+ followed by 8 to 15 digits), or returns null. */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim().replace(/[\s.\-()]/g, '');
  const withPlus = trimmed.startsWith('00') ? `+${trimmed.slice(2)}` : trimmed;
  return /^\+[1-9]\d{7,14}$/.test(withPlus) ? withPlus : null;
}

/** +2250707123456 → +225 •••• 56 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `+${digits.slice(0, 3)} •••• ${digits.slice(-2)}`;
}

export const isSmsCode = (code: string) => new RegExp(`^\\d{${SMS_CODE_LENGTH}}$`).test(code);

/** Decides whether a new code may be sent, given the send times (ms) of recent codes. */
export function sendAllowed(recentSends: number[], now: number): { ok: true } | { ok: false; waitSeconds: number } {
  const inWindow = recentSends.filter(t => now - t < SMS_SEND_WINDOW_MS).sort((a, b) => b - a);
  const last = inWindow[0];
  if (last !== undefined && now - last < SMS_RESEND_DELAY_MS) return { ok: false, waitSeconds: Math.ceil((SMS_RESEND_DELAY_MS - (now - last)) / 1000) };
  if (inWindow.length >= SMS_MAX_SENDS_PER_WINDOW) { const oldest = inWindow[inWindow.length - 1]!; return { ok: false, waitSeconds: Math.ceil((SMS_SEND_WINDOW_MS - (now - oldest)) / 1000) }; }
  return { ok: true };
}
