import { z } from 'zod';
export const normalizePhone = (value: string) => value.replace(/[\s().-]/g, '');

/** Longest name the profile-creation trigger (handle_new_user) accepts: « Prénom Nom ». */
export const MAX_DISPLAY_NAME = 120;
export const displayName = (v: { firstName: string; lastName: string }) => `${v.firstName.trim()} ${v.lastName.trim()}`.trim();
const NAME_TOO_LONG = `Ton prénom et ton nom ensemble font au plus ${MAX_DISPLAY_NAME} caractères.`;

const identity = z.object({
  firstName: z.string().trim().min(1, 'Indique ton prénom.').max(60),
  lastName: z.string().trim().min(1, 'Indique ton nom.').max(60),
  email: z.string().trim().min(1, 'Indique ton adresse e-mail.').email('Adresse e-mail invalide.').max(254),
});
const nameFits = (v: { firstName: string; lastName: string }, ctx: z.RefinementCtx) => {
  if (displayName(v).length > MAX_DISPLAY_NAME) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['lastName'], message: NAME_TOO_LONG });
};

/** Inscription par e-mail : prénom, nom, e-mail et mot de passe. Le numéro se relie ensuite par le code WhatsApp. */
export const signupSchema = identity.extend({
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères.').max(128),
}).superRefine(nameFits);

/** Account-creation test mode: same identity checks, the password never leaves the browser. */
export const signupTestSchema = identity.superRefine(nameFits);

/** What the profile-creation trigger would store for an e-mail sign-up (mirror of handle_new_user). */
export const signupProfilePreview = (v: { firstName: string; lastName: string; email: string }) =>
  ({ name: displayName(v), email: v.email.trim(), phone: '', phoneVerified: false });

/** Test data on the reserved « .invalid » domain: no e-mail can ever be delivered to it. */
export const TEST_SIGNUP = { firstName: 'Awa', lastName: 'Essai', email: 'essai@sankofa-test.invalid', password: 'Essai-Sankofa-2026' } as const;
