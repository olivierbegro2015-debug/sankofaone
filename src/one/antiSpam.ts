// Browser-safe anti-spam rules for public forms: a hidden trap field that people never see or fill,
// and a minimum time between the form appearing and its sending. Robots fill every field and send at once.
export const HONEYPOT_FIELD = 'sk_confirm_fax';
/** A person needs at least this long to read and fill a public form. */
export const MIN_FILL_MS = 2000;

export function looksAutomated(input: { honeypot?: string | null | undefined; elapsedMs?: number | null | undefined }): boolean {
  if ((input.honeypot ?? '').trim() !== '') return true;
  const t = input.elapsedMs;
  return typeof t !== 'number' || !Number.isFinite(t) || t < MIN_FILL_MS;
}
