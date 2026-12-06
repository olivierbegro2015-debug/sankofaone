import { z } from 'zod';

export type PartnerIdentity = { country: string; profession: string; organization: string; registration_number: string };
export const partnerIdentityKey = (app: PartnerIdentity) => JSON.stringify([app.country, app.profession, app.organization, app.registration_number]);

export const verificationInput = z.object({
  issuer: z.string().trim().min(2).max(160),
  source: z.string().trim().min(5).max(500),
  checkedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().min(5).max(1000),
  confirmed: z.literal(true),
});
const storedVerification = verificationInput.extend({ identity: z.string(), checkedBy: z.string().uuid(), recordedAt: z.string().datetime() });
export type PartnerVerification = z.infer<typeof storedVerification>;

export function verificationDateValid(day: string, today: string) {
  const parsed = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day && day <= today;
}
export function currentPartnerVerification(app: PartnerIdentity, value: unknown): PartnerVerification | null {
  const result = storedVerification.safeParse(value);
  if (!result.success || result.data.identity !== partnerIdentityKey(app) || !verificationDateValid(result.data.checkedOn, result.data.recordedAt.slice(0, 10))) return null;
  return result.data;
}
export function partnerActivationError(app: PartnerIdentity, value: unknown): string | null {
  return app.country === 'CI' && !currentPartnerVerification(app, value)
    ? 'Enregistre d’abord le contrôle de l’inscription ou de l’agrément pour cette candidature ivoirienne.' : null;
}