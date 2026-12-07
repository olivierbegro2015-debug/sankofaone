// V5.3 « SANKOFA ADAPT » — deterministic, explainable presentation rules (browser-safe).
// Inputs are limited to what the user declared or what the app already knows about the dossier: need, validated
// country, step, verified commercial rights, consents. Outputs only change the order of the four spaces, one hint and
// one resume suggestion. They never grant rights, change a legal status or touch a price.
export const ADAPT_VERSION = 'ADAPT-2026-11-12';

export type AdaptSpace = 'create' | 'manage' | 'secure' | 'grow';
export const NEUTRAL_ORDER: readonly AdaptSpace[] = ['create', 'manage', 'secure', 'grow'];
/** Self-declared intent (V5.1 intake) — never a legal qualification. */
export type DeclaredIntent = 'ALREADY_OPERATING' | 'NEW_ACTIVITY' | 'ALREADY_REGISTERED';

export type AdaptInput = {
  /** Feature flag (FEATURES.v53_adapt). */
  enabled: boolean;
  /** Explicit « personalization » consent. Absent or refused ⇒ standard experience. */
  consent: boolean;
  intent?: DeclaredIntent | null | undefined;
  /** The country is part of the 54 supported packs (validated server-side when the business was created). */
  countryActive: boolean;
  /** Latest creation dossier status, if any. */
  formStatus?: string | null | undefined;
  /** Days since the draft was last saved. */
  draftIdleDays?: number | null | undefined;
  /** Official proof recorded by staff (OFFICIAL_PROOF_RECORDED). */
  officialProof: boolean;
  /** Days since a resume suggestion was last shown on this device (frequency cap). */
  lastResumeShownDaysAgo?: number | null | undefined;
};

export type AdaptOutput = {
  mode: 'NEUTRAL' | 'ADAPTED';
  /** Rule that produced the output, logged without personal data. */
  ruleId: string;
  version: string;
  /** Always the four spaces: personalization re-orders, it never hides a space. */
  order: AdaptSpace[];
  hint: string | null;
  /** Plain-language explanation shown under « Pourquoi ? ». */
  reason: string;
  /** Offer one resume of an idle draft. */
  resume: boolean;
};

const RESUME_IDLE_DAYS = 3;
const RESUME_CAP_DAYS = 7;
const front = (s: AdaptSpace): AdaptSpace[] => [s, ...NEUTRAL_ORDER.filter(x => x !== s)];
const neutral = (ruleId: string, reason: string): AdaptOutput => ({ mode: 'NEUTRAL', ruleId, version: ADAPT_VERSION, order: [...NEUTRAL_ORDER], hint: null, reason, resume: false });

/**
 * Rule priority (cahier V5.3 § 6.3): 1 legal / safety / country, 2 verified status and rights,
 * 3 explicit preference, 4 journey event. A/B experiments (priority 5) are not wired: all are OFF.
 */
export function adapt(i: AdaptInput): AdaptOutput {
  if (!i.enabled) return neutral('FLAG_OFF', 'Affichage standard.');
  if (!i.consent) return neutral('NO_CONSENT', 'Affichage standard : tu n’as pas activé les suggestions adaptées.');
  // Priority 1 — no tailored legal suggestion for a country without a pack.
  if (!i.countryActive) return neutral('P1_COUNTRY', 'Affichage standard : les démarches de ce pays ne sont pas encore ouvertes.');
  const base = { mode: 'ADAPTED' as const, version: ADAPT_VERSION };
  // Priority 4 is computed once and added to whichever ordering rule wins (it never changes the order).
  const resume = i.formStatus === 'DRAFT' && (i.draftIdleDays ?? 0) >= RESUME_IDLE_DAYS
    && (i.lastResumeShownDaysAgo == null || i.lastResumeShownDaysAgo >= RESUME_CAP_DAYS);
  // Priority 2 — verified status.
  if (i.officialProof) return { ...base, ruleId: 'P2_PROOF', order: front('manage'), hint: 'Ton entreprise est immatriculée : Gérer passe en premier.', reason: 'La preuve officielle de ton immatriculation est enregistrée par l’équipe.', resume: false };
  // Priority 3 — explicit, self-declared need.
  // A creation dossier in progress wins over the situation declared at sign-up.
  if (i.intent === 'ALREADY_REGISTERED' && !i.formStatus) return { ...base, ruleId: 'P3_EXISTING', order: front('manage'), hint: 'Découvre Gérer avant de compléter tes justificatifs.', reason: 'Tu as indiqué que ton entreprise existe déjà. Les modules s’ouvrent après vérification de ton certificat.', resume: false };
  if (i.intent === 'ALREADY_OPERATING' || i.intent === 'NEW_ACTIVITY' || i.formStatus) {
    return { ...base, ruleId: resume ? 'P4_RESUME' : 'P3_CREATE', order: front('create'), hint: resume ? 'Tu peux reprendre ton dossier là où tu t’es arrêté.' : 'Formaliser ton activité passe en premier.', reason: resume ? 'Ton brouillon n’a pas bougé depuis quelques jours. Rien n’est perdu : il est enregistré.' : 'Tu as indiqué vouloir formaliser ton activité.', resume };
  }
  return neutral('NO_SIGNAL', 'Affichage standard : aucun besoin déclaré.');
}
