import type { SupabaseClient } from '@supabase/supabase-js';
import PizZip from 'pizzip';
import type { Business, RecordItem } from './types';
import { LIBRARY_ROUTES, LIBRARY_VERSION, resolveRoute, templateTitle, type Circuit, type Contribution } from './cepiciLibrary';
import { seatCity } from './seatPlan';

const BLANK = '____________________';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const LEGAL_FORM_NAMES: Record<string, string> = { EI: 'Entreprise individuelle', SARLU: 'SARL unipersonnelle', SARL: 'SARL', SASU: 'SAS unipersonnelle', SAS: 'SAS', SA: 'Société anonyme', SCOOPS: 'Société coopérative simplifiée', 'COOP-CA': 'Société coopérative avec conseil d’administration', ASSOCIATION: 'Association', ONG: 'ONG', FONDATION: 'Fondation', SCI: 'Société civile immobilière', GIE: 'Groupement d’intérêt économique', SUCCURSALE: 'Succursale', BUREAU_REP: 'Bureau de représentation' };

/** Données issues uniquement du dossier : aucune valeur n’est inventée, les champs absents restent à compléter. */
export function libraryData(business: Business, record: RecordItem, actorName: string, today = new Date()) {
  const d = record.data as Record<string, unknown>;
  const s = (k: string) => { const v = d[k]; return v === undefined || v === null || v === '' ? undefined : String(v); };
  const ident = [s('idGivenNames'), s('idSurname')].filter(Boolean).join(' ') || undefined;
  const manager = s('manager') ?? ident;
  const form = s('legalForm') ?? business.legalForm;
  const name = s('companyName') ?? business.name;
  const city = s('city') ?? (business.city || undefined);
  const capital = s('capital') ? Number(s('capital')).toLocaleString('fr-FR') : undefined;
  const person = { nom_complet: manager, date_naissance: s('idBirthDate'), nationalite: s('idNationality'), adresse: s('address'), qualite: form === 'EI' ? 'Entrepreneur individuel' : form?.startsWith('SAS') ? 'Président' : 'Gérant' };
  const amount = (k: string) => (s(k) && /^\d+$/.test(s(k)!) ? Number(s(k)).toLocaleString('fr-FR') : undefined);
  const day = (k: string) => (s(k) && /^\d{4}-\d{2}-\d{2}$/.test(s(k)!) ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${s(k)}T12:00:00Z`)) : undefined);
  const lot = [s('seatLot') && `Lot ${s('seatLot')}`, s('seatIlot') && `Îlot ${s('seatIlot')}`].filter(Boolean).join(', ') || undefined;
  const landlord = s('hasLandlord') === 'oui';
  return {
    organisation: { denomination: name, forme: LEGAL_FORM_NAMES[form ?? ''] ?? form, objet: s('activity') ?? business.activity, capital_fcfa: capital, sigle: undefined },
    societe: { denomination: name, forme: LEGAL_FORM_NAMES[form ?? ''] ?? form, objet: s('activity') ?? business.activity, capital_fcfa: capital, siege: s('address'), duree: '99 ans' },
    siege: { adresse_complete: s('address'), commune: s('seatCommune') ?? city, ville: seatCity(s('seatCommune'), city), quartier: s('seatQuartier'), rue: s('seatStreet'), lot: s('seatLot'), ilot: s('seatIlot'), parcelle: undefined, repere: s('seatLandmark'), latitude: s('seatLatitude'), longitude: s('seatLongitude') },
    signataire: person,
    mandant: person, associe_unique: person, president: person, gerant: person, dirigeant: person, fondateur: person,
    dirigeants: [person], associes: [{ ...person, nature_personne: 'Personne physique' }],
    preneur: { nom: name, forme: form, representant: manager },
    bailleur: landlord ? { nom: s('lessorName'), adresse: s('lessorAddress') } : {},
    bail: landlord ? { date_effet: day('leaseStart'), duree: s('leaseDurationMonths') ? `${s('leaseDurationMonths')} mois` : undefined, loyer_mensuel_fcfa: amount('monthlyRent'), depot_garantie_fcfa: amount('leaseDeposit') } : {},
    local: { activite: s('activity') ?? business.activity, adresse: s('address'), lot, superficie: s('premisesArea') },
    signature: { ville: city, date: new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(today) },
    preparateur: { nom: actorName },
  };
}

/** Résout un chemin du type « associes[0].nom_complet » dans les données. */
export function resolvePath(data: unknown, path: string): unknown {
  let o: unknown = data;
  for (const part of path.trim().split('.')) {
    const m = /^([^[\]]+)(?:\[(\d+)\])?$/.exec(part); if (!m) return undefined;
    o = o && typeof o === 'object' ? (o as Record<string, unknown>)[m[1]!] : undefined;
    if (m[2] !== undefined) o = Array.isArray(o) ? o[Number(m[2])] : undefined;
    if (o === undefined || o === null) return undefined;
  }
  return o;
}

const xmlEscape = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xmlUnescape = (v: string) => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Remplace les balises {{chemin}} paragraphe par paragraphe (même découpées en plusieurs segments), sans toucher au reste de la mise en page. */
export function fillDocx(bytes: Uint8Array, data: unknown): { content: Uint8Array; missing: string[] } {
  const missing = new Set<string>();
  const zip = new PizZip(bytes);
  const sub = (text: string) => text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_m, path: string) => { const v = resolvePath(data, path); if (v === undefined || v === '') { missing.add(path.trim()); return BLANK; } return String(v); });
  for (const file of Object.keys(zip.files).filter(f => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f))) {
    const xml = zip.file(file)!.asText();
    const out = xml.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, para => {
      const runs = [...para.matchAll(/(<w:t(?: [^>]*)?>)([\s\S]*?)(<\/w:t>)/g)];
      const full = runs.map(r => xmlUnescape(r[2]!)).join('');
      if (!full.includes('{{')) return para;
      // Certains modèles fournis ont une accolade ouvrante manquante (« {resolutions.r1}} ») : la balise est réparée avant remplissage.
      const filled = sub(full.replace(/(^|[^{])\{([A-Za-z_][\w.[\]]*)\}\}/g, '$1{{$2}}')); let i = 0;
      return para.replace(/(<w:t)(?: [^>]*)?(>)([\s\S]*?)(<\/w:t>)/g, () => (i++ === 0 ? `<w:t xml:space="preserve">${xmlEscape(filled)}</w:t>` : '<w:t></w:t>'));
    });
    zip.file(file, out);
  }
  return { content: zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array, missing: [...missing] };
}

async function sha(bytes: Uint8Array) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource)), b => b.toString(16).padStart(2, '0')).join(''); }
export function fromBase64(b64: string) { const bin = atob(b64); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }

/** Génère et archive les projets Word du parcours (non officiels, à valider). Les formulaires officiels CEPICI restent à télécharger depuis l’autorité. */
export async function generateLibraryPack(db: SupabaseClient<any>, business: Business, record: RecordItem, actorName: string): Promise<string[]> {
  const d = record.data as Record<string, unknown>;
  const route = resolveRoute(String(d['legalForm'] ?? business.legalForm), (d['circuit'] as Circuit) || 'ssp', (d['contributionType'] as Contribution) || 'numeraire');
  const stems = route ? LIBRARY_ROUTES[route]?.private ?? [] : [];
  const data = libraryData(business, record, actorName);
  const ids: string[] = [];
  const { LIBRARY_TEMPLATES } = await import('./libraryTemplates.server');
  const { libraryTemplateAvailable } = await import('./nationalLaw');
  const { localizeDocx } = await import('./nationalLaw.server');
  for (const stem of stems) {
    const b64 = LIBRARY_TEMPLATES[stem]; if (!b64 || !libraryTemplateAvailable(stem, business.country)) continue;
    // Adaptation nationale (OHADA) du modèle avant remplissage ; un modèle encore propre au droit ivoirien n'est pas produit.
    const local = localizeDocx(fromBase64(b64), business.country);
    if (local.residual.length) continue;
    const { content } = fillDocx(local.content, data);
    const id = crypto.randomUUID(); const storagePath = `${business.id}/${id}`;
    const name = `Projet non officiel — ${templateTitle(stem)} — ${record.title}`.slice(0, 170) + '.docx';
    const up = await db.storage.from('documents').upload(storagePath, content, { contentType: DOCX, upsert: false });
    if (up.error) throw new Error(`storage: ${up.error.message}`);
    const { data: last } = await db.from('documents').select('version').eq('business_id', business.id).eq('name', name).order('version', { ascending: false }).limit(1).maybeSingle();
    const { error } = await db.from('documents').insert({ id, business_id: business.id, name, category: 'Formalisation', mime_type: DOCX, size: content.length, checksum: await sha(content), version: Number(last?.version ?? 0) + 1, storage_path: storagePath });
    if (error) throw new Error(`documents: ${error.message} (${LIBRARY_VERSION})`);
    ids.push(id);
    // Version PDF automatique à côté du Word modifiable.
    const { docxToPdf } = await import('./docxPdf.server');
    const pdfBytes = await docxToPdf(content, name.replace(/\.docx$/, ''), 'Projet non officiel préparé par Sankofa One — à valider');
    const pdfId = crypto.randomUUID(); const pdfPath = `${business.id}/${pdfId}`; const pdfName = name.replace(/\.docx$/, '.pdf');
    const upPdf = await db.storage.from('documents').upload(pdfPath, pdfBytes, { contentType: 'application/pdf', upsert: false });
    if (upPdf.error) throw new Error(`storage: ${upPdf.error.message}`);
    const { error: pdfErr } = await db.from('documents').insert({ id: pdfId, business_id: business.id, name: pdfName, category: 'Formalisation', mime_type: 'application/pdf', size: pdfBytes.length, checksum: await sha(pdfBytes), version: Number(last?.version ?? 0) + 1, storage_path: pdfPath });
    if (pdfErr) throw new Error(`documents: ${pdfErr.message} (${LIBRARY_VERSION})`);
    ids.push(pdfId);
  }
  return ids;
}
