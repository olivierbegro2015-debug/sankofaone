// Browser-safe anti-spam rules for public forms: a hidden trap field that people never see or fill,
// and a minimum time between the form appearing and its sending. Robots fill every field and send at once.
export const HONEYPOT_FIELD = 'sk_confirm_fax';
/** A person needs at least this long to read and fill a public form. */
export const MIN_FILL_MS = 2000;

/** Fast/autofilled submissions wait out the minimum instead of being discarded as spam. */
export async function waitForMinimumFillTime(startedAt: number | null): Promise<void> {
  const elapsed = startedAt === null ? 0 : Math.max(0, Date.now() - startedAt);
  const remaining = Math.max(0, MIN_FILL_MS - elapsed);
  if (remaining > 0) await new Promise<void>(resolve => setTimeout(resolve, remaining));
}

export function looksAutomated(input: { honeypot?: string | null | undefined; elapsedMs?: number | null | undefined }): boolean {
  if ((input.honeypot ?? '').trim() !== '') return true;
  const t = input.elapsedMs;
  return typeof t !== 'number' || !Number.isFinite(t) || t < MIN_FILL_MS;
}
