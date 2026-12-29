// Partner clientele (« Apporter des clients »): browser-safe shared rules. The engine and the payment
// finalization function apply them; the partner space and the back-office only display them.
import { PUBLIC_DESK_PROFESSIONS } from './partnerProfessions';
import { activePlan } from './payments';

/** Public bodies and formalization desks have their own desk: they do not bring clients nor earn commissions. */
export const NO_CLIENTELE_PROFESSIONS = PUBLIC_DESK_PROFESSIONS;
export const canBringClients = (profession: string) => !NO_CLIENTELE_PROFESSIONS.includes(profession);

/** SANKOFA ONE's own fees that earn a commission (never marketplace orders or expert fees). */
export const COMMISSION_PRODUCTS = ['FORMALISATION', 'TPE', 'PME', 'TPE_AN', 'PME_AN', 'UPGRADE'] as const;
/** Rate stored in basis points (100 = 1 %); capped so a typing error cannot give away a payment. */
export const MAX_COMMISSION_BP = 5000;
export const commissionAmount = (amount: number, rateBp: number) => Math.floor(amount * rateBp / 10_000);
export const percentToBp = (raw: string): number | null => {
  const v = Number(String(raw).replace(',', '.').trim());
  if (!Number.isFinite(v) || v < 0) return null;
  const bp = Math.round(v * 100);
  return bp > MAX_COMMISSION_BP ? null : bp;
};
export const bpToPercent = (bp: number) => (bp / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export type ClientSource = 'LINK' | 'CREATED' | 'BATCH';
export const CLIENT_SOURCE_LABEL: Record<ClientSource, string> = { LINK: 'Par ton lien', CREATED: 'Inscrit par toi', BATCH: 'Inscription par lot' };

/** Where the client is on the journey, from creation to growth. */
export type ClientStage = 'SIGNED_UP' | 'CREATING' | 'CREATED' | 'MANAGING' | 'GROWING';
export const CLIENT_STAGES: ClientStage[] = ['SIGNED_UP', 'CREATING', 'CREATED', 'MANAGING', 'GROWING'];
export const CLIENT_STAGE_LABEL: Record<ClientStage, string> = {
  SIGNED_UP: 'Inscrit', CREATING: 'Création en cours', CREATED: 'Entreprise créée', MANAGING: 'Gestion (TPE)', GROWING: 'Croissance (PME)',
};
export type ClientBusiness = { formalizationStatus: string | null; payments: { product: string; status: string; created_at: string }[] };
/** Most advanced stage over the client's companies. */
export function clientStage(businesses: ClientBusiness[], now = Date.now()): ClientStage {
  let best = 0;
  for (const b of businesses) {
    const plan = activePlan(b.payments, now);
    const s = plan === 'PME' ? 4 : plan === 'TPE' ? 3 : b.formalizationStatus === 'OFFICIAL_PROOF_RECORDED' ? 2 : 1;
    best = Math.max(best, s);
  }
  return CLIENT_STAGES[best]!;
}

/** Days a partner's hand-over link stays valid. */
export const HANDOVER_DAYS = 7;
export const isHandoverToken = (t: string) => /^[A-Za-z0-9_-]{20,80}$/.test(t);

/** Partner's personal link: opens sign-up on the partner's country page with the referral code. */
export const partnerInviteLink = (origin: string, country: string, code: string) => `${origin}/pays/${country.toLowerCase()}?parrain=${encodeURIComponent(code)}&mode=signup#acces`;
export const handoverLink = (origin: string, token: string) => `${origin}/confier/${token}`;

/** A commission still to pay is cancelled once its client payment has been refunded; a paid one stays on record. */
export const commissionState = (status: string, refunded: boolean): string => status === 'DUE' && refunded ? 'CANCELLED' : status;

export async function refundedPayments(db: { from: (t: string) => any }, q: (x: any) => PromiseLike<unknown>, paymentIds: string[]): Promise<Set<string>> {
  const ids = [...new Set(paymentIds.filter(Boolean))], out = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const rows = await q(db.from('payments').select('id').in('id', ids.slice(i, i + 100)).eq('status', 'REFUNDED')) as { id: string }[];
    for (const r of rows ?? []) out.add(r.id);
  }
  return out;
}
