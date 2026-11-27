// Browser-safe rules for the business seat of a creation dossier (Côte d'Ivoire):
// lease details, landlord ID, CIE / SODECI bill and the hand-drawn location plan.
// Values read by AI are proposals the client confirms; the plan is an indicative sketch, never an official survey.

/** Lease details the client types (only when a landlord rents the premises). */
export const LEASE_FIELDS = ['hasLandlord', 'seatTenure', 'lessorName', 'lessorAddress', 'lessorPhone', 'lessorIdNumber', 'monthlyRent', 'leaseStart', 'leaseDurationMonths', 'leaseDeposit', 'premisesArea'] as const;
/** Seat location read on the utility bill (then confirmed), plus an optional device position. */
export const SEAT_FIELDS = ['utilityProvider', 'billHolder', 'billContract', 'seatCommune', 'seatQuartier', 'seatLot', 'seatIlot', 'seatStreet', 'seatLandmark', 'seatDeviceLatitude', 'seatDeviceLongitude'] as const;
/** Original documents linked to the dossier (must belong to the business). */
export const SEAT_DOC_FIELDS = ['lessorIdDocumentId', 'utilityBillDocumentId'] as const;
/** Written only by the server when the plan is generated. */
export const SEAT_SERVER_FIELDS = ['seatLatitude', 'seatLongitude', 'seatLocationSource', 'seatGeocodedAddress', 'seatPlanDocumentId', 'seatPlanWordDocumentId', 'seatPlanAt', 'seatPlanInputHash'] as const;

export const UTILITY_PROVIDERS: Record<string, string> = { CIE: 'Électricité · CIE', SODECI: 'Eau · SODECI' };

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim());
const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
const phoneOk = (v: string) => /^\+?[0-9 ().-]{8,20}$/.test(v) && v.replace(/\D/g, '').length >= 8;

/** Format errors on the lease and seat fields (completeness is never required: only the ID card is mandatory). */
export function seatFieldsError(d: Record<string, unknown>): string {
  const has = str(d['hasLandlord']);
  if (has && !['oui', 'non'].includes(has)) return 'Choix du local invalide.';
  for (const [k, label, max] of [['monthlyRent', 'Loyer mensuel', 12], ['leaseDeposit', 'Dépôt de garantie', 12], ['leaseDurationMonths', 'Durée du bail', 3]] as const) {
    const v = str(d[k]);
    if (v && !new RegExp(`^\\d{1,${max}}$`).test(v)) return `${label} : indique un nombre entier.`;
  }
  const months = str(d['leaseDurationMonths']);
  if (months && (Number(months) < 1 || Number(months) > 120)) return 'Durée du bail : entre 1 et 120 mois.';
  const start = str(d['leaseStart']);
  if (start && !validDate(start)) return 'Date de début du bail invalide.';
  const phone = str(d['lessorPhone']);
  if (phone && !phoneOk(phone)) return 'Téléphone du bailleur invalide.';
  const provider = str(d['utilityProvider']);
  if (provider && !UTILITY_PROVIDERS[provider]) return 'Facture : choisis CIE ou SODECI.';
  const lat = d['seatDeviceLatitude'], lng = d['seatDeviceLongitude'];
  if ((lat !== undefined && lat !== '') || (lng !== undefined && lng !== '')) {
    const a = Number(lat), o = Number(lng);
    if (!Number.isFinite(a) || !Number.isFinite(o) || Math.abs(a) > 90 || Math.abs(o) > 180) return 'Position du téléphone invalide.';
  }
  for (const k of ['lessorName', 'lessorAddress', 'lessorIdNumber', 'premisesArea', 'billHolder', 'billContract', 'seatCommune', 'seatQuartier', 'seatLot', 'seatIlot', 'seatStreet', 'seatLandmark']) {
    if (str(d[k]).length > 160) return 'Une information du local est trop longue (160 caractères maximum).';
  }
  return '';
}

/** What is still missing before the location plan can be drawn. */
export function seatPlanBlockers(d: Record<string, unknown>): string[] {
  const out: string[] = [];
  const device = str(d['seatDeviceLatitude']) && str(d['seatDeviceLongitude']);
  if (!str(d['seatCommune']) && !device) out.push('Indique la commune du local (lue sur ta facture CIE ou SODECI).');
  if (!str(d['seatLot']) && !str(d['seatIlot']) && !str(d['seatStreet']) && !str(d['seatLandmark']) && !device) out.push('Indique le lot, l’îlot, la rue ou un repère du local.');
  return out;
}

/** Address sent to the map search: the lot / îlot are kept for the plan, Google does not know them. */
export function seatQuery(d: Record<string, unknown>): string {
  const parts = [str(d['seatStreet']), str(d['seatQuartier']), str(d['seatCommune'])].filter(Boolean);
  return [...parts, 'Côte d’Ivoire'].join(', ');
}

/** Stable fingerprint of the inputs, so an unchanged seat never triggers new map requests. */
export function seatInputKey(d: Record<string, unknown>): string {
  return ['seatCommune', 'seatQuartier', 'seatLot', 'seatIlot', 'seatStreet', 'seatLandmark', 'seatDeviceLatitude', 'seatDeviceLongitude', 'billHolder', 'billContract', 'utilityProvider'].map(k => str(d[k]).toLowerCase()).join('|');
}

/** « Lot 35 · Îlot 100 » as printed on Ivorian bills. */
export function lotLabel(d: Record<string, unknown>): string {
  return [str(d['seatLot']) && `Lot ${str(d['seatLot'])}`, str(d['seatIlot']) && `Îlot ${str(d['seatIlot'])}`].filter(Boolean).join(' · ');
}

export type GeoPoint = { lat: number; lng: number };
export type Landmark = GeoPoint & { name: string; type: string };
export type SketchMark = { name: string; type: string; x: number; y: number; meters: number; dir: string };

const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const rad = (d: number) => (d * Math.PI) / 180;

/** Bearing (degrees from north, clockwise) and distance in metres between two points. */
export function bearingDistance(from: GeoPoint, to: GeoPoint): { bearing: number; meters: number } {
  const dLat = rad(to.lat - from.lat), dLng = rad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  const meters = 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
  const y = Math.sin(dLng) * Math.cos(rad(to.lat));
  const x = Math.cos(rad(from.lat)) * Math.sin(rad(to.lat)) - Math.sin(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.cos(dLng);
  const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return { bearing, meters };
}

/**
 * Places up to `max` landmarks around the seat on a normalised sketch (x right = east, y up = north, both in −1…1).
 * Landmarks registered on the same point as the seat are skipped, names deduplicated and one landmark kept per direction.
 */
export function sketchMarks(center: GeoPoint, landmarks: Landmark[], max = 6): SketchMark[] {
  const seen = new Set<string>(), sectors = new Set<number>();
  const rows = landmarks
    .map(l => ({ l, ...bearingDistance(center, l) }))
    .filter(r => r.meters >= 12 && r.meters <= 1500)
    .sort((a, b) => a.meters - b.meters);
  const far = Math.max(60, ...rows.map(r => r.meters));
  const out: SketchMark[] = [];
  for (const r of rows) {
    const key = r.l.name.trim().toLowerCase();
    const sector = Math.round(r.bearing / 45) % 8;
    if (!key || seen.has(key) || sectors.has(sector)) continue;
    seen.add(key); sectors.add(sector);
    const radius = Math.min(0.9, Math.max(0.42, Math.sqrt(r.meters / far) * 0.9));
    out.push({ name: r.l.name.trim().slice(0, 40), type: r.l.type, x: Math.sin(rad(r.bearing)) * radius, y: Math.cos(rad(r.bearing)) * radius, meters: Math.round(r.meters / 10) * 10, dir: DIRS[sector]! });
    if (out.length >= max) break;
  }
  return out;
}

/** Main road orientation from its bounding box: wider than tall → east-west. */
export function roadOrientation(bounds?: { northeast: GeoPoint; southwest: GeoPoint }): 'EW' | 'NS' {
  if (!bounds) return 'EW';
  const width = Math.abs(bounds.northeast.lng - bounds.southwest.lng) * Math.cos(rad((bounds.northeast.lat + bounds.southwest.lat) / 2));
  const height = Math.abs(bounds.northeast.lat - bounds.southwest.lat);
  return width >= height ? 'EW' : 'NS';
}

// Communes et sous-préfectures du District autonome d'Abidjan : hors de cette liste, la commune du local est sa propre ville.
const ABIDJAN = ['abobo', 'adjame', 'attecoube', 'cocody', 'koumassi', 'marcory', 'plateau', 'port-bouet', 'treichville', 'yopougon', 'anyama', 'bingerville', 'songon'];
const fold = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
/** Ville du siège déduite de la commune lue sur la facture ; sinon la ville déclarée. */
export function seatCity(commune: string | undefined, fallback: string | undefined): string | undefined {
  if (!commune?.trim()) return fallback;
  return ABIDJAN.includes(fold(commune)) ? 'Abidjan' : commune.trim();
}
export const mapsLink = (p: GeoPoint) => `https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

/** Domaines où le domaine personnalisé dispose de sa propre clé Google Maps navigateur (vide tant que le propriétaire n'en a pas fourni). */
export const MAPS_OWN_KEY_HOSTS: readonly string[] = [];
/**
 * La carte intégrée n'est affichée que là où la clé navigateur est autorisée : la clé gérée ne fonctionne que sur
 * *.lovable.app et *.lovableproject.com (hors aperçu protégé « -devserver- », dont l'adresse ne doit jamais être transmise).
 * Ailleurs, seul le lien « Voir sur Google Maps » est proposé ; le plan PDF/Word reste produit côté serveur.
 */
export function mapsEmbedAllowed(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h.includes('-devserver-')) return false;
  if (h.endsWith('.lovable.app') || h.endsWith('.lovableproject.com')) return true;
  return MAPS_OWN_KEY_HOSTS.some(d => h === d || h.endsWith(`.${d}`));
}
