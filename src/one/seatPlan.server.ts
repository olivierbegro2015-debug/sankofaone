// Hand-drawn style location plan (« plan dit manuscrit ») from the confirmed bill details and Google Maps.
// Indicative sketch, not to scale and never an official survey; the editable Word plan is filled from the same data.
import type { SupabaseClient } from '@supabase/supabase-js';
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { Business, RecordItem } from './types';
import { lotLabel, mapsLink, roadOrientation, seatQuery, sketchMarks, UTILITY_PROVIDERS, type GeoPoint, type Landmark, type SketchMark } from './seatPlan';

const GATEWAY = 'https://connector-gateway.lovable.dev/google_maps';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const LANDMARK_TYPES = ['pharmacy', 'school', 'church', 'mosque', 'gas_station', 'market', 'bank', 'supermarket', 'hospital', 'police', 'post_office', 'bus_station'];

export class MapsError extends Error {}

async function maps(path: string, init?: RequestInit): Promise<any> {
  const lovable = process.env['LOVABLE_API_KEY'], key = process.env['GOOGLE_MAPS_API_KEY'];
  if (!lovable || !key) throw new MapsError('Google Maps n’est pas connecté à l’application.');
  const res = await fetch(`${GATEWAY}${path}`, { ...init, headers: { Authorization: `Bearer ${lovable}`, 'X-Connection-Api-Key': key, ...(init?.headers ?? {}) } });
  if (res.status === 403) {
    const body = await res.text();
    console.error('maps 403', body.slice(0, 400));
    if (body.includes('API_KEY_HTTP_REFERRER_BLOCKED')) throw new MapsError('La clé Google Maps du serveur est limitée par site web : choisis « Aucune » ou « Adresses IP » dans Google Cloud.');
    if (body.includes('API_KEY_SERVICE_BLOCKED')) throw new MapsError('La clé Google Maps du serveur n’autorise pas ce service : ajoute-le à la liste des API autorisées.');
    throw new MapsError('Google Maps a refusé la demande (403).');
  }
  if (!res.ok) { const body = await res.text(); console.error(`maps ${res.status}`, body.slice(0, 400)); throw new MapsError(`Google Maps est indisponible pour le moment [${res.status}].`); }
  return res.json();
}

export type SeatLocation = GeoPoint & { source: 'GPS' | 'ADRESSE'; address: string; precise: boolean };

/** Device position when the client is on site, otherwise the street / quartier / commune read on the bill. */
export async function locateSeat(d: Record<string, unknown>): Promise<SeatLocation> {
  const lat = Number(d['seatDeviceLatitude']), lng = Number(d['seatDeviceLongitude']);
  if (d['seatDeviceLatitude'] !== undefined && d['seatDeviceLatitude'] !== '' && Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng, source: 'GPS', address: '', precise: true };
  const q = new URLSearchParams({ address: seatQuery(d), region: 'ci', language: 'fr', components: 'country:CI' });
  const r = await maps(`/maps/api/geocode/json?${q}`);
  const hit = r?.results?.[0];
  if (r?.status !== 'OK' || !hit) throw new MapsError('Adresse introuvable sur Google Maps : vérifie la commune et le quartier, ou utilise la position de ton téléphone sur place.');
  return { lat: hit.geometry.location.lat, lng: hit.geometry.location.lng, source: 'ADRESSE', address: String(hit.formatted_address ?? '').slice(0, 200), precise: ['ROOFTOP', 'RANGE_INTERPOLATED'].includes(hit.geometry.location_type) };
}

export async function nearestRoad(p: GeoPoint): Promise<{ name: string; orientation: 'EW' | 'NS' } | null> {
  const r = await maps(`/maps/api/geocode/json?${new URLSearchParams({ latlng: `${p.lat},${p.lng}`, result_type: 'route', language: 'fr' })}`);
  const hit = r?.results?.[0];
  if (!hit) return null;
  const name = hit.address_components?.find((c: any) => c.types?.includes('route'))?.long_name as string | undefined;
  return { name: name && !/^unnamed/i.test(name) ? name : '', orientation: roadOrientation(hit.geometry?.bounds ?? hit.geometry?.viewport) };
}

export async function nearbyLandmarks(p: GeoPoint): Promise<Landmark[]> {
  const r = await maps('/places/v1/places:searchNearby', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-FieldMask': 'places.displayName,places.location,places.primaryType' },
    body: JSON.stringify({ includedTypes: LANDMARK_TYPES, maxResultCount: 20, rankPreference: 'DISTANCE', languageCode: 'fr', locationRestriction: { circle: { center: { latitude: p.lat, longitude: p.lng }, radius: 600 } } }),
  });
  return (r?.places ?? []).filter((x: any) => x?.location && x?.displayName?.text).map((x: any) => ({ name: String(x.displayName.text), type: String(x.primaryType ?? ''), lat: x.location.latitude, lng: x.location.longitude }));
}

// ——— Drawing ———
const INK = rgb(0.09, 0.16, 0.46), GREY = rgb(0.4, 0.4, 0.45);
const W = 595.28, H = 841.89;
const SAFE = /[\x20-\x7E\u00A0-\u00FF\u0152\u0153\u0178\u2018-\u201E\u2022\u2026\u2013\u2014\u20AC]/;
const safe = (s: string) => [...s.replace(/[\u00a0\u202f]/g, ' ')].map(ch => (SAFE.test(ch) ? ch : '?')).join('');
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}

/** Wobbly hand-drawn polyline (top-left coordinates). */
function sketch(page: PDFPage, r: () => number, pts: [number, number][], width = 1.3, closed = false, amp = 1.3) {
  const all = closed ? [...pts, pts[0]!] : pts;
  let d = `M ${all[0]![0].toFixed(1)} ${all[0]![1].toFixed(1)}`;
  for (let i = 1; i < all.length; i++) {
    const [x1, y1] = all[i - 1]!, [x2, y2] = all[i]!;
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / 16));
    const nx = -(y2 - y1) / (len || 1), ny = (x2 - x1) / (len || 1);
    for (let k = 1; k <= n; k++) {
      const t = k / n, j = k === n ? 0 : (r() - 0.5) * 2 * amp;
      d += ` L ${(x1 + (x2 - x1) * t + nx * j).toFixed(1)} ${(y1 + (y2 - y1) * t + ny * j).toFixed(1)}`;
    }
  }
  page.drawSvgPath(d, { x: 0, y: H, borderColor: INK, borderWidth: width, borderLineCap: 1 });
}
const circle = (cx: number, cy: number, rad: number): [number, number][] => Array.from({ length: 12 }, (_, i) => [cx + Math.cos((i / 12) * Math.PI * 2) * rad, cy + Math.sin((i / 12) * Math.PI * 2) * rad]);
function write(page: PDFPage, font: PDFFont, text: string, x: number, top: number, size: number, opts: { center?: boolean; color?: ReturnType<typeof rgb>; rotate?: number } = {}) {
  const t = safe(text);
  const w = font.widthOfTextAtSize(t, size);
  page.drawText(t, { x: opts.center ? x - w / 2 : x, y: H - top, size, font, color: opts.color ?? INK, ...(opts.rotate ? { rotate: degrees(opts.rotate) } : {}) });
}

export type PlanInput = {
  seed: string; company: string; commune: string; quartier: string; lot: string; street: string; landmark: string;
  location: SeatLocation; road: { name: string; orientation: 'EW' | 'NS' } | null; marks: SketchMark[];
  bill: string; lessor: string; city: string; date: string; signer: string;
};

export async function drawHandPlan(input: PlanInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const { HAND_FONT_B64 } = await import('./handFont.server');
  const bin = atob(HAND_FONT_B64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const hand = await pdf.embedFont(bytes, { subset: true });
  const small = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.setTitle(`Plan de localisation — ${input.company}`); pdf.setAuthor('Sankofa One · Legalis Africa'); pdf.setCreator('Sankofa One — plan dit manuscrit');
  const page = pdf.addPage([W, H]);
  const r = seeded(input.seed);

  write(page, hand, 'PLAN DE LOCALISATION', W / 2, 58, 28, { center: true });
  sketch(page, r, [[160, 66], [436, 66]], 1.1, false, 0.8);
  write(page, hand, cut(input.company, 48), W / 2, 90, 17, { center: true });
  write(page, hand, cut([input.commune && `Commune de ${input.commune}`, input.quartier && `Quartier ${input.quartier}`].filter(Boolean).join(' · ') || 'Côte d’Ivoire', 70), W / 2, 110, 13, { center: true });

  // Cadre du croquis.
  const L = 40, R = 555, T = 125, B = 595, cx = 297, cy = 350;
  sketch(page, r, [[L, T], [R, T], [R, B], [L, B]], 1.4, true, 1.6);

  // Voie principale (deux traits) et voie d'accès.
  const ew = input.road?.orientation !== 'NS';
  const roadName = input.road?.name || 'Voie principale';
  if (ew) {
    const ry = cy + 62;
    sketch(page, r, [[L + 8, ry - 13], [R - 8, ry - 13]], 1.4, false, 1.8);
    sketch(page, r, [[L + 8, ry + 13], [R - 8, ry + 13]], 1.4, false, 1.8);
    write(page, hand, cut(roadName, 52), cx + 70, ry + 4, 11, { center: true });
    sketch(page, r, [[cx - 6, cy + 22], [cx - 6, ry - 13]], 1.1); sketch(page, r, [[cx + 6, cy + 22], [cx + 6, ry - 13]], 1.1);
  } else {
    const rx = cx + 82;
    sketch(page, r, [[rx - 13, T + 8], [rx - 13, B - 8]], 1.4, false, 1.8);
    sketch(page, r, [[rx + 13, T + 8], [rx + 13, B - 8]], 1.4, false, 1.8);
    write(page, hand, cut(roadName, 48), rx + 4, cy + 150, 11, { rotate: 90 });
    sketch(page, r, [[cx + 35, cy - 6], [rx - 13, cy - 6]], 1.1); sketch(page, r, [[cx + 35, cy + 6], [rx - 13, cy + 6]], 1.1);
  }

  // Le siège : rectangle hachuré, croix et étiquettes.
  const sx = cx - 35, sy = cy - 22, sw = 70, sh = 44;
  sketch(page, r, [[sx, sy], [sx + sw, sy], [sx + sw, sy + sh], [sx, sy + sh]], 2, true, 1);
  for (let k = 1; k < 5; k++) sketch(page, r, [[sx + k * 14 - 10, sy + sh - 2], [sx + k * 14 + 6, sy + 2]], 0.7, false, 0.5);
  write(page, hand, 'SIÈGE', cx, sy - 8, 15, { center: true });
  if (input.lot) write(page, hand, input.lot, cx, sy + sh + 16, 12, { center: true });

  // Repères (pharmacie, école, église…) placés selon leur direction réelle.
  const rx = 215, ry = 190;
  for (const m of input.marks) {
    let px = cx + m.x * rx, py = cy - m.y * ry;
    if (Math.abs(px - cx) < 60 && Math.abs(py - cy) < 45) py += py > cy ? 45 : -45;
    const roadX = cx + 82, roadY = cy + 62;
    if (ew && Math.abs(py - roadY) < 26) py = py > roadY ? roadY + 30 : roadY - 30;
    if (!ew && Math.abs(px - roadX) < 30) px = px > roadX ? roadX + 34 : roadX - 34;
    px = Math.min(R - 30, Math.max(L + 18, px)); py = Math.min(B - 30, Math.max(T + 22, py));
    sketch(page, r, circle(px, py, 7), 1.2, true, 0.6);
    const label = cut(m.name, 26), lw = hand.widthOfTextAtSize(safe(label), 10.5);
    // Étiquette à droite, sauf si elle déborde du cadre ou traverse la voie principale.
    const hitsSite = py > sy - 26 && py < sy + sh + 24 && px < sx && px + 11 + lw > sx - 4;
    const right = !hitsSite && px + 11 + lw < R - 6 && (ew || px > roadX || px + 11 + lw < roadX - 16);
    write(page, hand, label, right ? px + 11 : px - 11 - lw, py + 4, 10.5);
    write(page, hand, `~ ${m.meters} m`, right ? px + 11 : px - 11 - hand.widthOfTextAtSize(`~ ${m.meters} m`, 9), py + 16, 9, { color: GREY });
  }
  if (input.landmark) write(page, hand, `Repère : ${cut(input.landmark, 40)}`, L + 14, B - 30, 11);

  // Flèche du nord.
  sketch(page, r, [[515, 190], [515, 145]], 1.5); sketch(page, r, [[508, 156], [515, 145], [522, 156]], 1.5);
  write(page, hand, 'N', 515, 140, 14, { center: true });
  write(page, hand, 'Schéma non à l’échelle', L + 14, B - 12, 10, { color: GREY });

  // Informations du local.
  const loc = input.location;
  const lines = [
    input.lot && `Lot et îlot : ${input.lot}`,
    input.street && `Rue : ${input.street}`,
    `Coordonnées GPS : ${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)} (${loc.source === 'GPS' ? 'position relevée sur place' : 'position approximative du quartier, à confirmer sur place'})`,
    input.bill,
    input.lessor,
    `Fait à ${input.city || '____________'}, le ${input.date}`,
    `Nom et signature : ${input.signer || '____________________'}`,
  ].filter(Boolean) as string[];
  let top = 625;
  for (const line of lines) {
    // Retour à la ligne sur les mots pour les informations longues.
    const words = line.split(' '); let cur = '';
    for (const w of words) { if (hand.widthOfTextAtSize(safe(`${cur} ${w}`.trim()), 12.5) > R - L && cur) { write(page, hand, cur, L, top, 12.5); top += 17; cur = w; } else cur = `${cur} ${w}`.trim(); }
    write(page, hand, cur, L, top, 12.5); top += 21;
  }

  const foot = 'Plan dit manuscrit, indicatif et non officiel, préparé par Sankofa One d’après la facture fournie et des données Google Maps. À vérifier sur place avant tout dépôt.';
  page.drawText(safe(foot), { x: L, y: 46, size: 7.5, font: small, color: GREY, maxWidth: R - L, lineHeight: 9.5 });
  page.drawText(safe(`Repères © Google · ${mapsLink(loc)}`), { x: L, y: 26, size: 7, font: small, color: GREY });
  return pdf.save();
}

async function sha(bytes: Uint8Array) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource)), b => b.toString(16).padStart(2, '0')).join(''); }
async function store(db: SupabaseClient<any>, businessId: string, name: string, mime: string, content: Uint8Array): Promise<string> {
  const id = crypto.randomUUID(), path = `${businessId}/${id}`;
  const up = await db.storage.from('documents').upload(path, content, { contentType: mime, upsert: false });
  if (up.error) throw new Error(`storage: ${up.error.message}`);
  const { data: last } = await db.from('documents').select('version').eq('business_id', businessId).eq('name', name).order('version', { ascending: false }).limit(1).maybeSingle();
  const { error } = await db.from('documents').insert({ id, business_id: businessId, name, category: 'Formalisation', mime_type: mime, size: content.length, checksum: await sha(content), version: Number(last?.version ?? 0) + 1, storage_path: path });
  if (error) throw new Error(`documents: ${error.message}`);
  return id;
}

/** Locates the seat, draws the hand-drawn PDF plan, fills the editable Word plan and archives both. Returns the server-owned fields. */
export async function generateSeatPlan(db: SupabaseClient<any>, business: Business, record: RecordItem, actorName: string) {
  const d = record.data as Record<string, unknown>;
  const s = (k: string) => String(d[k] ?? '').trim();
  const location = await locateSeat(d);
  const [road, landmarks] = await Promise.all([nearestRoad(location).catch(e => { console.error('road', e); return null; }), nearbyLandmarks(location).catch(e => { console.error('landmarks', e); return [] as Landmark[]; })]);
  const company = s('companyName') || business.name;
  const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  const provider = UTILITY_PROVIDERS[s('utilityProvider')] ?? '';
  const pdfBytes = await drawHandPlan({
    seed: record.id, company, commune: s('seatCommune'), quartier: s('seatQuartier'), lot: lotLabel(d), street: s('seatStreet'), landmark: s('seatLandmark'),
    location, road, marks: sketchMarks(location, landmarks),
    bill: provider ? `D’après la facture ${provider}${s('billContract') ? ` n° ${s('billContract')}` : ''}${s('billHolder') ? ` au nom de ${s('billHolder')}` : ''}` : '',
    lessor: s('hasLandlord') === 'oui' && s('lessorName') ? `Bailleur : ${s('lessorName')}` : '',
    city: s('city') || business.city || s('seatCommune'), date, signer: s('manager'),
  });
  const base = `Plan de localisation — ${record.title}`.slice(0, 150);
  const pdfId = await store(db, business.id, `${base} (manuscrit).pdf`, 'application/pdf', pdfBytes);
  const patch = { seatLatitude: Number(location.lat.toFixed(6)), seatLongitude: Number(location.lng.toFixed(6)), seatLocationSource: location.source, seatGeocodedAddress: location.address };
  // Version Word modifiable : modèle « plan de localisation » rempli avec les mêmes données.
  let wordId = '';
  const { LIBRARY_TEMPLATES } = await import('./libraryTemplates.server');
  const tpl = LIBRARY_TEMPLATES['04_PLAN_LOCALISATION_VIERGE'];
  if (tpl) {
    const { fillDocx, fromBase64, libraryData } = await import('./libraryPack.server');
    const { content } = fillDocx(fromBase64(tpl), libraryData(business, { ...record, data: { ...record.data, ...patch } }, actorName));
    wordId = await store(db, business.id, `${base} (modifiable).docx`, DOCX, content);
  }
  return { ...patch, seatPlanDocumentId: pdfId, seatPlanWordDocumentId: wordId, seatPlanAt: new Date().toISOString() };
}
