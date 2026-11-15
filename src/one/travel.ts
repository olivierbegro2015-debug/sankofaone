// Billets d'avion pour une mission (module Gérer) — règles partagées navigateur / serveur / tests.
// Le dirigeant décrit le voyage ; une agence de voyages partenaire, validée et du même pays, envoie un devis ;
// le dirigeant l'accepte, puis l'agence indique la référence du billet émis. Le billet est réglé directement à l'agence.
export const TRAVEL_PROFESSION = 'agence_voyage';
export const TRAVEL_CABINS = { ECONOMY: 'Économique', PREMIUM_ECONOMY: 'Économique premium', BUSINESS: 'Affaires', FIRST: 'Première' } as const;
export type TravelCabin = keyof typeof TRAVEL_CABINS;
export const TRAVEL_STATUS = { REQUESTED: 'En attente d’un devis', QUOTED: 'Devis reçu', ACCEPTED: 'Devis accepté — billet en cours d’émission', TICKETED: 'Billet émis', CANCELLED: 'Annulée' } as const;
export type TravelStatus = keyof typeof TRAVEL_STATUS;
export const MAX_TRAVEL_DAYS_AHEAD = 365;
export const MAX_TRAVELERS = 9;

const txt = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export interface TravelInput { origin: unknown; destination: unknown; departDate: unknown; returnDate?: unknown; travelers: unknown; travelerNames: unknown; cabin: unknown; flexible?: unknown; purpose: unknown }
/** today au format AAAA-MM-JJ (fuseau du serveur). */
export function travelRequestError(t: TravelInput, today: string): string | null {
  if (!txt(t.origin, 2, 80)) return 'Indique la ville de départ.';
  if (!txt(t.destination, 2, 80)) return 'Indique la ville d’arrivée.';
  if (String(t.origin).trim().toLowerCase() === String(t.destination).trim().toLowerCase()) return 'Le départ et l’arrivée doivent être différents.';
  if (!isDate(t.departDate) || t.departDate < today) return 'Choisis une date de départ à partir d’aujourd’hui.';
  if (t.departDate > addDays(today, MAX_TRAVEL_DAYS_AHEAD)) return 'La date de départ doit être dans les 12 prochains mois.';
  if (t.returnDate !== undefined && t.returnDate !== null && t.returnDate !== '' && (!isDate(t.returnDate) || t.returnDate < t.departDate)) return 'La date de retour doit suivre la date de départ.';
  if (!Number.isInteger(t.travelers) || (t.travelers as number) < 1 || (t.travelers as number) > MAX_TRAVELERS) return `Indique entre 1 et ${MAX_TRAVELERS} voyageurs.`;
  if (!txt(t.travelerNames, 2, 500)) return 'Indique les noms des voyageurs, comme sur leur passeport.';
  if (!(String(t.cabin) in TRAVEL_CABINS)) return 'Choisis la classe.';
  if (t.flexible !== undefined && typeof t.flexible !== 'boolean') return 'Indique si les dates sont flexibles.';
  if (!txt(t.purpose, 5, 500)) return 'Décris l’objet de la mission (5 à 500 caractères).';
  return null;
}

export interface QuoteInput { amount: unknown; currency: unknown; validUntil: unknown; note?: unknown }
export function travelQuoteError(q: QuoteInput, today: string, departDate: string): string | null {
  if (!Number.isSafeInteger(q.amount) || (q.amount as number) < 1 || (q.amount as number) > 1e12) return 'Indique le prix total du billet (nombre entier).';
  if (typeof q.currency !== 'string' || !/^[A-Z]{3}$/.test(q.currency)) return 'Devise invalide.';
  if (!isDate(q.validUntil) || q.validUntil < today || q.validUntil > departDate) return 'Le devis doit rester valable au moins jusqu’à aujourd’hui et au plus jusqu’au départ.';
  if (q.note !== undefined && q.note !== null && q.note !== '' && !txt(q.note, 1, 1000)) return 'Message : 1000 caractères au plus.';
  return null;
}

export const ticketReferenceError = (v: unknown) => (typeof v === 'string' && /^[A-Z0-9][A-Z0-9 -]{1,39}$/i.test(v.trim()) ? null : 'Indique la référence de réservation ou le numéro du billet.');

/** Qui peut faire quoi, à partir de l'état enregistré. */
export interface TravelRow { status: TravelStatus; country: string; agency_user_id: string | null; quote_valid_until: string | null }
export interface AgencyRow { status: string; profession: string; country: string; organization?: string | null }
export const isActiveAgency = (me: AgencyRow | null | undefined): me is AgencyRow => Boolean(me && me.status === 'APPROVED' && me.profession === TRAVEL_PROFESSION);
/** Une agence du même pays répond à une demande ouverte ou met à jour son propre devis tant qu'il n'est pas accepté. */
export function canQuote(me: AgencyRow | null | undefined, r: TravelRow, agencyId: string): boolean {
  if (!isActiveAgency(me) || me.country !== r.country) return false;
  return r.status === 'REQUESTED' || (r.status === 'QUOTED' && r.agency_user_id === agencyId);
}
export const canAccept = (r: TravelRow, today: string) => r.status === 'QUOTED' && Boolean(r.quote_valid_until && r.quote_valid_until >= today);
export const canTicket = (r: TravelRow, agencyId: string) => r.status === 'ACCEPTED' && r.agency_user_id === agencyId;
export const canCancel = (r: TravelRow) => r.status === 'REQUESTED' || r.status === 'QUOTED' || r.status === 'ACCEPTED';
