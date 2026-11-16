// Omnicanal lot 2 : liens et QR codes de campagne (règles pures, navigateur + serveur).
// Choix d'Olivier : créés et coupés par lui et par les admins d'un pays (leur pays seulement) ; la première campagne compte, 30 jours.
// Le lien et le QR ne portent qu'un code aléatoire : aucun nom, téléphone ni document.
export const CAMPAIGN_RULES_VERSION = 'OMNI-CAMPAIGN-2026-11-1';
export const CAMPAIGN_WINDOW_DAYS = 30;
const DAY = 864e5;
/** Tolérance d'horloge entre le téléphone et le serveur. */
const CLOCK_SLACK_MS = 10 * 60 * 1000;

export const CAMPAIGN_CHANNELS = ['AFFICHE', 'FLYER', 'RADIO', 'TELEVISION', 'PRESSE', 'RESEAU_SOCIAL', 'SALON', 'EVENEMENT', 'AUTRE'] as const;
export type CampaignChannel = typeof CAMPAIGN_CHANNELS[number];
export const CAMPAIGN_CHANNEL_LABEL: Record<CampaignChannel, string> = {
  AFFICHE: 'Affiche', FLYER: 'Prospectus', RADIO: 'Radio', TELEVISION: 'Télévision', PRESSE: 'Presse',
  RESEAU_SOCIAL: 'Réseau social', SALON: 'Salon ou foire', EVENEMENT: 'Événement', AUTRE: 'Autre',
};
export const isCampaignChannel = (v: unknown): v is CampaignChannel => typeof v === 'string' && (CAMPAIGN_CHANNELS as readonly string[]).includes(v);

/** Alphabet sans caractères ambigus (pas de 0/o, 1/l/i). */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const isCampaignCode = (v: unknown): v is string => typeof v === 'string' && /^[a-z2-9]{8}$/.test(v);
export function campaignCodeFrom(bytes: Uint8Array): string {
  if (bytes.length < 8) throw new Error('8 octets aléatoires attendus.');
  return Array.from(bytes.slice(0, 8), b => ALPHABET[b % ALPHABET.length]).join('');
}

export function campaignInputError(input: { name?: unknown; country?: unknown; channel?: unknown }): string | null {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 80) return 'Donne un nom à la campagne (2 à 80 caractères).';
  if (typeof input.country !== 'string' || !/^[A-Z]{2}$/.test(input.country)) return 'Choisis le pays de la campagne.';
  if (!isCampaignChannel(input.channel)) return 'Choisis le canal de la campagne.';
  return null;
}

/** Global (ALL) : tous les pays ; admin d'un pays : seulement ce pays. */
export const canManageCampaign = (scope: { global: boolean; countries: readonly string[] }, country: string) => scope.global || scope.countries.includes(country);

/** Lien public du QR : la page du pays (langue officielle par défaut) avec le seul code de campagne. */
export const campaignLink = (origin: string, country: string, code: string) => `${origin.replace(/\/+$/, '')}/pays/${country.toLowerCase()}?campagne=${code}`;

/** Côté navigateur : la première campagne vue reste retenue 30 jours ; ensuite une nouvelle peut la remplacer. */
export function keepFirstCampaign(current: { campaign?: string; campaignAt?: number }, incoming: string | undefined, nowMs: number): { campaign?: string; campaignAt?: number } {
  const live = current.campaign && typeof current.campaignAt === 'number' && nowMs - current.campaignAt <= CAMPAIGN_WINDOW_DAYS * DAY && current.campaignAt <= nowMs + CLOCK_SLACK_MS;
  if (live) return { campaign: current.campaign!, campaignAt: current.campaignAt! };
  if (incoming) return { campaign: incoming, campaignAt: nowMs };
  if (current.campaign && typeof current.campaignAt !== 'number') return { campaign: current.campaign, campaignAt: nowMs }; // ancien parcours sans date
  return {};
}

export type AttributionRefusal = 'UNKNOWN' | 'INACTIVE' | 'ALREADY' | 'FUTURE' | 'EXPIRED' | 'ACCOUNT_BEFORE';
/**
 * Côté serveur : une inscription est liée à une campagne seulement si le compte a été créé
 * après la première arrivée par le lien et dans les 30 jours qui suivent. Un compte déjà existant ne compte pas.
 */
export function attributionDecision(input: { capturedAtMs: number; accountCreatedAtMs: number; nowMs: number; campaign: { active: boolean } | null; alreadyAttributed: boolean }): { ok: true } | { ok: false; reason: AttributionRefusal } {
  const { capturedAtMs: c, accountCreatedAtMs: a, nowMs: n } = input;
  if (input.alreadyAttributed) return { ok: false, reason: 'ALREADY' };
  if (!input.campaign) return { ok: false, reason: 'UNKNOWN' };
  if (!input.campaign.active) return { ok: false, reason: 'INACTIVE' };
  if (!Number.isFinite(c) || c > n + CLOCK_SLACK_MS) return { ok: false, reason: 'FUTURE' };
  if (n - c > CAMPAIGN_WINDOW_DAYS * DAY) return { ok: false, reason: 'EXPIRED' };
  if (!Number.isFinite(a) || a < c - CLOCK_SLACK_MS) return { ok: false, reason: 'ACCOUNT_BEFORE' };
  if (a - c > CAMPAIGN_WINDOW_DAYS * DAY) return { ok: false, reason: 'EXPIRED' };
  return { ok: true };
}

/** Chiffres d'une campagne : inscriptions liées, dossiers de création ouverts et paiements confirmés de ces comptes. */
export function campaignStats(input: {
  attributions: readonly { campaign_id: string; user_id: string }[];
  owners: readonly { user_id: string; business_id: string }[];
  formalizations: readonly { business_id: string }[];
  payments: readonly { user_id: string | null; status: string }[];
}): Map<string, { signups: number; dossiers: number; paid: number }> {
  const out = new Map<string, { signups: number; dossiers: number; paid: number }>();
  const withDossier = new Set(input.formalizations.map(f => f.business_id));
  const usersOf = new Map<string, Set<string>>();
  for (const a of input.attributions) { if (!usersOf.has(a.campaign_id)) usersOf.set(a.campaign_id, new Set()); usersOf.get(a.campaign_id)!.add(a.user_id); }
  for (const [id, users] of usersOf) {
    const businesses = new Set(input.owners.filter(o => users.has(o.user_id)).map(o => o.business_id));
    out.set(id, {
      signups: users.size,
      dossiers: [...businesses].filter(b => withDossier.has(b)).length,
      paid: input.payments.filter(p => p.status === 'PAID' && p.user_id && users.has(p.user_id)).length,
    });
  }
  return out;
}
