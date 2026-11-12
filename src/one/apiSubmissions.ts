// Prospects and dossiers sent by authorized partner applications (Sankofa One API, scopes leads:write / dossiers:write).
// Browser-safe rules shared by the API handler, the acceptance page and the tests.
// A submission is only a proposal: nothing enters a Sankofa One account until the person accepts it there, and
// nothing is ever filed with an administration automatically (the dossier stays a draft that the person completes,
// confirms with the mandate and sends to review).
import { z } from 'zod';
import { COUNTRIES } from './countries';

export const SUBMISSION_RULESET = 'SUB-2026-11-11';
export const SUBMISSION_TTL_DAYS = 30;
export const SUBMISSION_DAILY_QUOTA = 200; // per application, rolling 24 h
export const CONSENT_MAX_AGE_DAYS = 30;

export type SubmissionKind = 'LEAD' | 'DOSSIER';
export type SubmissionStatus = 'RECEIVED' | 'ACCEPTED' | 'REFUSED' | 'WITHDRAWN' | 'EXPIRED';
export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  RECEIVED: 'En attente de l’accord de la personne', ACCEPTED: 'Acceptée par la personne', REFUSED: 'Refusée par la personne',
  WITHDRAWN: 'Retirée par l’application', EXPIRED: 'Expirée sans réponse (données effacées)',
};
export const CONSENT_METHODS = ['WEB_FORM', 'MOBILE_APP', 'SIGNED_PAPER', 'IN_PERSON', 'RECORDED_CALL'] as const;
export const CONSENT_METHOD_LABELS: Record<(typeof CONSENT_METHODS)[number], string> = {
  WEB_FORM: 'Formulaire en ligne', MOBILE_APP: 'Application mobile', SIGNED_PAPER: 'Formulaire papier signé', IN_PERSON: 'En personne', RECORDED_CALL: 'Appel enregistré',
};
/** Forms a partner may propose; the entreprenant status needs the person's own 5-answer orientation in Sankofa One. */
export const DOSSIER_FORMS = ['EI', 'SARLU', 'SARL', 'SAS', 'SASU', 'SA', 'SCOOPS', 'COOP-CA', 'ASSOCIATION', 'ONG', 'FONDATION'] as const;

// Keys a partner could be tempted to send: identity numbers, files and filing decisions never pass through the API.
const FORBIDDEN_KEY = /^(id(Number|Document.*)?|passport.*|cni.*|nni|birth.*|document.*|file.*|attachment.*|content(Base64)?|status|mandate|honourDeclaration|transmissionConsent|deposit.*|official.*|signature.*|payment.*|amount|price)$/i;
export const FORBIDDEN_MESSAGE = 'Les pièces d’identité, fichiers, signatures, paiements et décisions de dépôt ne passent jamais par l’API : la personne les fournit et les confirme elle-même dans Sankofa One.';

const SAFE = /^[^\u0000-\u001f\u007f<>{}\\]*$/; // no control characters, markup or template braces
const safeText = (min: number, max: number) => z.string().trim().min(min).max(max).regex(SAFE, 'Caractères non autorisés.');
const personName = z.string().trim().min(1).max(80).regex(/^[\p{L}\p{M}' .-]+$/u, 'Nom invalide.');

export const submissionSchema = z.object({
  kind: z.enum(['LEAD', 'DOSSIER']),
  externalRef: z.string().regex(/^[A-Za-z0-9_.:-]{1,64}$/, 'externalRef : 1 à 64 caractères (lettres, chiffres, _ . : -).'),
  country: z.string().regex(/^[A-Z]{2}$/).refine(c => COUNTRIES.some(x => x.code === c), 'Pays non pris en charge.'),
  person: z.object({
    firstName: personName,
    lastName: personName,
    phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, 'Téléphone au format international E.164, par exemple +2250700000000.').optional(),
    email: z.string().trim().toLowerCase().max(160).email('E-mail invalide.').optional(),
  }).strict().refine(p => Boolean(p.phone || p.email), 'Indique au moins un téléphone ou un e-mail de la personne.'),
  activity: safeText(3, 400),
  city: safeText(2, 120),
  intent: z.enum(['ALREADY_OPERATING', 'NEW_ACTIVITY', 'ALREADY_REGISTERED']).optional(),
  dossier: z.object({
    companyName: safeText(2, 120),
    legalForm: z.enum(DOSSIER_FORMS),
    capital: z.string().regex(/^\d{1,13}$/, 'Capital : nombre entier en unités monétaires.').optional(),
    address: safeText(3, 200).optional(),
  }).strict().optional(),
  consent: z.object({
    given: z.literal(true, { message: 'Le consentement explicite de la personne est obligatoire (consent.given = true).' }),
    textVersion: z.string().regex(/^[A-Za-z0-9_.-]{1,40}$/, 'consent.textVersion : version du texte de consentement montré à la personne.'),
    collectedAt: z.string().datetime({ offset: true }),
    method: z.enum(CONSENT_METHODS),
    evidenceRef: z.string().regex(/^[A-Za-z0-9_.:/-]{1,120}$/, 'consent.evidenceRef : référence de la preuve conservée par ton application.'),
  }).strict(),
}).strict().superRefine((v, ctx) => {
  if (v.kind === 'DOSSIER' && !v.dossier) ctx.addIssue({ code: 'custom', path: ['dossier'], message: 'Un dossier doit contenir dossier.companyName et dossier.legalForm.' });
  if (v.kind === 'LEAD' && v.dossier) ctx.addIssue({ code: 'custom', path: ['dossier'], message: 'Un prospect ne contient pas de dossier : utilise kind = DOSSIER.' });
});
export type SubmissionInput = z.infer<typeof submissionSchema>;

/** Finds forbidden keys anywhere in the body, so the partner gets an explicit reason instead of a generic error. */
export function forbiddenKeys(raw: unknown, path = ''): string[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  return Object.entries(raw as Record<string, unknown>).flatMap(([k, v]) => [
    ...(FORBIDDEN_KEY.test(k) && !(path === '' && k === 'kind') ? [path + k] : []),
    ...(k === 'consent' ? [] : forbiddenKeys(v, `${path}${k}.`)),
  ]);
}

/** Validates a partner body. Returns the normalized value or a list of readable errors. */
export function parseSubmission(raw: unknown, now = Date.now()): { ok: true; value: SubmissionInput } | { ok: false; errors: string[] } {
  const forbidden = forbiddenKeys(raw);
  if (forbidden.length) return { ok: false, errors: [`${FORBIDDEN_MESSAGE} (${forbidden.join(', ')})`] };
  const r = submissionSchema.safeParse(raw);
  if (!r.success) return { ok: false, errors: r.error.issues.slice(0, 10).map(i => `${i.path.join('.') || 'body'} : ${i.message}`) };
  const at = Date.parse(r.data.consent.collectedAt);
  if (at > now + 5 * 60_000) return { ok: false, errors: ['consent.collectedAt : date dans le futur.'] };
  if (now - at > CONSENT_MAX_AGE_DAYS * 864e5) return { ok: false, errors: [`consent.collectedAt : consentement de plus de ${CONSENT_MAX_AGE_DAYS} jours, recueille-le à nouveau.`] };
  return { ok: true, value: r.data };
}

/** Stable serialization used for the evidence hash (key order independent). */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value as object).sort().map(k => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(value ?? null);
}

export const maskPhoneE164 = (p: string) => p.length > 6 ? `${p.slice(0, 4)} ${'•'.repeat(Math.max(2, p.length - 7))} ${p.slice(-3)}` : '•••';
export const maskEmail = (e: string) => { const [u = '', d = ''] = e.split('@'); return `${u.slice(0, 1)}•••@${d}`; };

/** What a person sees before deciding: no full contact, no partner internals. */
export type SubmissionPreview = {
  ok: true; status: SubmissionStatus; expired: boolean; kind: SubmissionKind; country: string;
  app: { name: string; family: string }; firstName: string; activity: string; city: string;
  companyName: string | null; legalForm: string | null; contact: string; consentMethod: string; consentAt: string; expiresAt: string;
  canShareProgress: boolean;
};
