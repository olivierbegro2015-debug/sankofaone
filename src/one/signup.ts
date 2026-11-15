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

/** Addresses on domains reserved for tests (RFC 2606 / 6761): no message can ever be delivered to them. */
export const isTestAddress = (email: string) => /@([a-z0-9-]+\.)*([a-z0-9-]+\.(invalid|test|example|localhost)|example\.(com|net|org))$/i.test(email.trim());
export const TEST_ADDRESS_ONLY = 'En mode test, utilise seulement une adresse d’essai (par exemple essai@sankofa-test.invalid), jamais une vraie adresse.';

/** True when the page is in account-creation test mode: no real sign-up, resend or other auth call may start from it. */
export const isTestSignupUrl = (search: string) => new URLSearchParams(search).get('test') === '1';
export const TEST_NO_REAL_SIGNUP = 'Mode test : aucune vraie inscription ne peut partir de cette page.';

/** Account-creation test mode: same identity checks, test addresses only, and any other field (the password) is refused. */
const TEST_FIELDS = ['firstName', 'lastName', 'email'];
export const TEST_FIELDS_ONLY = 'Le mode test n’accepte que le prénom, le nom et l’adresse d’essai.';
export const signupTestSchema = z.custom<Record<string, unknown>>(v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => TEST_FIELDS.includes(k)), { error: TEST_FIELDS_ONLY }).pipe(identity.superRefine(nameFits)).superRefine((v, ctx) => {
  if (!isTestAddress(v.email)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['email'], message: TEST_ADDRESS_ONLY });
});

/** What the profile-creation trigger would store for an e-mail sign-up (mirror of handle_new_user). */
export const signupProfilePreview = (v: { firstName: string; lastName: string; email: string }) =>
  ({ name: displayName(v), email: v.email.trim(), phone: '', phoneVerified: false });

/** Test data on the reserved « .invalid » domain: no e-mail can ever be delivered to it. */
export const TEST_SIGNUP = { firstName: 'Awa', lastName: 'Essai', email: 'essai@sankofa-test.invalid', password: 'Essai-Sankofa-2026' } as const;
