// V5.1 « informel d'abord » — browser-safe intake rules (CDC-SANKOFA-ONE-V5.1 § 3, 6, 11).
// The intent is a self-declaration kept beside the business: it never sets a legal status, and no personal
// data (name, phone, ID) is collected before the ONE ID. Shared by the simulator, the home page and the engine.
export const INTAKE_VERSION = 'V51-INTAKE-2026-11';

export type Intent = 'ALREADY_OPERATING' | 'NEW_ACTIVITY' | 'ALREADY_REGISTERED';
export type PartialStatus = 'NONE' | 'SOME_DOCUMENT' | 'UNSURE';
export type SinceBucket = 'LT1Y' | '1TO3Y' | 'GT3Y' | 'NO_ANSWER';
export type Channel = 'web' | 'mobile' | 'whatsapp' | 'partner';

export const INTENTS: { id: Intent; title: string; text: string }[] = [
  { id: 'ALREADY_OPERATING', title: 'J’ai une activité et je veux créer mon entreprise', text: 'Boutique, atelier, service : tu as déjà une activité.' },
  { id: 'NEW_ACTIVITY', title: 'Je veux créer mon entreprise', text: 'Tu as un projet ou tu démarres.' },
  { id: 'ALREADY_REGISTERED', title: 'Mon entreprise est déjà créée', text: 'Ajoute-la pour bien la gérer et la faire grandir.' },
];
export const SINCE_OPTIONS: [SinceBucket, string][] = [['LT1Y', 'Moins d’un an'], ['1TO3Y', '1 à 3 ans'], ['GT3Y', 'Plus de 3 ans'], ['NO_ANSWER', 'Je préfère ne pas répondre']];
/** « As-tu déjà un document officiel ? » — oui / non / pas sûr. */
export const PARTIAL_OPTIONS: [PartialStatus, string][] = [['SOME_DOCUMENT', 'Oui, j’ai déjà un document'], ['NONE', 'Non, aucune démarche'], ['UNSURE', 'Je ne sais pas']];

export type Intake = {
  correlationId: string; intent?: Intent; partial?: PartialStatus; since?: SinceBucket;
  channel: Channel; campaign?: string; partner?: string; country?: string; ruleset?: string;
  /** Accepted partner-batch invitation; the engine re-checks it belongs to the signed-in account. */
  batchItem?: string;
  /** Omnicanal lot 2 : moment de la première arrivée par ce lien de campagne (ms) et envoi déjà fait au serveur. */
  campaignAt?: number; campaignSent?: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const pick = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (list as readonly unknown[]).includes(v) ? v as T : undefined;
const INTENT_IDS = INTENTS.map(i => i.id);
const PARTIAL_IDS = PARTIAL_OPTIONS.map(p => p[0]);
const SINCE_IDS = SINCE_OPTIONS.map(s => s[0]);
const CHANNELS: Channel[] = ['web', 'mobile', 'whatsapp', 'partner'];

/** Keeps only known, PII-free values; anything else is dropped (never rejected, never guessed). */
export function sanitizeIntake(raw: unknown): Intake | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Record<'correlationId' | 'intent' | 'partial' | 'since' | 'channel' | 'campaign' | 'partner' | 'country' | 'ruleset' | 'batchItem' | 'campaignAt' | 'campaignSent', unknown>>;
  if (typeof r.correlationId !== 'string' || !UUID.test(r.correlationId)) return null;
  const intent = pick(r.intent, INTENT_IDS);
  const out: Intake = { correlationId: r.correlationId.toLowerCase(), channel: pick(r.channel, CHANNELS) ?? 'web' };
  if (intent) out.intent = intent;
  // Sub-answers only make sense for « j'exerce déjà ».
  if (intent === 'ALREADY_OPERATING') {
    const partial = pick(r.partial, PARTIAL_IDS), since = pick(r.since, SINCE_IDS);
    if (partial) out.partial = partial; if (since) out.since = since;
  }
  if (typeof r.campaign === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(r.campaign)) {
    out.campaign = r.campaign;
    if (typeof r.campaignAt === 'number' && Number.isFinite(r.campaignAt) && r.campaignAt > 0) out.campaignAt = Math.floor(r.campaignAt);
    if (r.campaignSent === true) out.campaignSent = true;
  }
  if (typeof r.partner === 'string' && UUID.test(r.partner)) out.partner = r.partner.toLowerCase();
  if (typeof r.country === 'string' && /^[A-Z]{2}$/.test(r.country)) out.country = r.country;
  if (typeof r.batchItem === 'string' && UUID.test(r.batchItem)) out.batchItem = r.batchItem.toLowerCase();
  if (typeof r.ruleset === 'string' && r.ruleset.length <= 40 && /^[\w.-]+$/.test(r.ruleset)) out.ruleset = r.ruleset;
  return out;
}

/** Business columns written at creation. « Activité déjà exercée » stays null unless the person said so. */
export function intakeColumns(i: Intake | null, countryCapabilityVersion: string): Record<string, unknown> {
  if (!i) return {};
  return {
    intake_correlation_id: i.correlationId,
    initial_intent: i.intent ?? null,
    activity_already_operating: i.intent === 'ALREADY_OPERATING' ? true : i.intent === 'NEW_ACTIVITY' ? false : null,
    partial_registration_status: i.partial ?? null,
    operating_since_bucket: i.since ?? null,
    onboarding_channel: i.channel,
    campaign_id: i.campaign ?? null,
    referrer_partner_id: i.partner ?? null,
    diagnostic_ruleset_version: i.ruleset ?? null,
    country_capability_version: countryCapabilityVersion,
  };
}

/** Badge shown on « Mon activité » (P06). Self-declared registration is labelled as not yet verified. */
export function intentBadge(intent: Intent | null | undefined, officialProof: boolean): string | null {
  if (officialProof) return null;
  if (intent === 'ALREADY_OPERATING') return 'Activité déjà exercée · en cours de formalisation';
  if (intent === 'NEW_ACTIVITY') return 'Projet en création';
  if (intent === 'ALREADY_REGISTERED') return 'Déjà immatriculée · preuve à vérifier';
  return null;
}

/** Attribution read from the landing URL (?campagne= / utm_campaign, ?partenaire=<uuid>, ?canal=). */
export function attributionFrom(search: string): Pick<Intake, 'campaign' | 'partner'> & { channel?: Channel } {
  const p = new URLSearchParams(search);
  const out: Pick<Intake, 'campaign' | 'partner'> & { channel?: Channel } = {};
  const campaign = p.get('campagne') ?? p.get('utm_campaign');
  if (campaign && /^[A-Za-z0-9_-]{1,64}$/.test(campaign)) out.campaign = campaign;
  const partner = p.get('partenaire');
  if (partner && UUID.test(partner)) { out.partner = partner.toLowerCase(); out.channel = 'partner'; }
  const canal = pick(p.get('canal'), CHANNELS); if (canal) out.channel = canal;
  return out;
}
