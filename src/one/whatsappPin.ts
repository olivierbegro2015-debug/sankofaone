// Personal WhatsApp secret code: rules shared by the account form and the server. Never stored or logged in clear.
export const PIN_MAX_FAILS = 5;
export const PIN_LOCK_MS = 30 * 60_000;
export function pinError(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) return 'Le code secret doit avoir exactement 6 chiffres.';
  if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'Choisis un code moins facile à deviner (pas 111111 ni 123456).';
  return null;
}
/** Sensitive WhatsApp actions that need the secret code before they run. */
export function needsWaPin(feature: string, values: Record<string, unknown>): boolean {
  return (feature === 'documents' && values['documentAction'] === 'SIGN') || (feature === 'fne' && values['fneAction'] === 'SEND');
}
export function pinLockAfterFailure(failed: number, now = Date.now()): string | null {
  return failed >= PIN_MAX_FAILS ? new Date(now + PIN_LOCK_MS).toISOString() : null;
}
