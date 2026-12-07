import { associatesError, contributionText, parseAssociates, shareAllocation, totalContribution } from './associates';
import type { SupabaseClient } from '@supabase/supabase-js';
import PizZip from 'pizzip';
import type { Business, RecordItem } from './types';
import { LIBRARY_ROUTES, LIBRARY_VERSION, resolveRoute, templateTitle, type Circuit, type Contribution } from './cepiciLibrary';
import { seatCity } from './seatPlan';
import { PREPARED_ACT_PREFIX } from './documentStatus';
import { sha256Hex as sha } from './hash';
import { fromBase64, xmlEscape, xmlUnescape } from './encoding';
export { fromBase64 };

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
  const quality = form === 'EI' ? 'Entrepreneur individuel' : form?.startsWith('SAS') ? 'Président' : 'Gérant';
  // Les modèles fournis nomment certains champs autrement (fonction, nationalit_, objet_social, montant_fcfa) : mêmes valeurs du dossier, sous les deux noms.
  const person = { nom_complet: manager, date_naissance: s('idBirthDate'), nationalite: s('idNationality'), nationalit_: s('idNationality'), adresse: s('address'), qualite: quality, fonction: quality };
  const amount = (k: string) => (s(k) && /^\d+$/.test(s(k)!) ? Number(s(k)).toLocaleString('fr-FR') : undefined);
  const day = (k: string) => (s(k) && /^\d{4}-\d{2}-\d{2}$/.test(s(k)!) ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${s(k)}T12:00:00Z`)) : undefined);
  const lot = [s('seatLot') && `Lot ${s('seatLot')}`, s('seatIlot') && `Îlot ${s('seatIlot')}`].filter(Boolean).join(', ') || undefined;
  const landlord = s('hasLandlord') === 'oui';
  return {
    organisation: { denomination: name, forme: LEGAL_FORM_NAMES[form ?? ''] ?? form, objet: s('activity') ?? business.activity, objet_social: s('activity') ?? business.activity, capital_fcfa: capital, sigle: undefined },
    societe: { denomination: name, forme: LEGAL_FORM_NAMES[form ?? ''] ?? form, objet: s('activity') ?? business.activity, capital_fcfa: capital, siege: s('address'), duree: '99 ans' },
    siege: { adresse_complete: s('address'), commune: s('seatCommune') ?? city, ville: seatCity(s('seatCommune'), city), quartier: s('seatQuartier'), rue: s('seatStreet'), lot: s('seatLot'), ilot: s('seatIlot'), parcelle: undefined, repere: s('seatLandmark'), latitude: s('seatLatitude'), longitude: s('seatLongitude') },
    capital: { montant_fcfa: capital, ...(() => { // répartition numéraire / nature, seulement si la liste des associés est cohérente
      const list = parseAssociates(d['associates']); const sv = Number(s('shareValue')) || undefined; const capN = Number(s('capital')) || undefined;
      if (!list || associatesError(list, capN, sv, form ?? '')) return {};
      const fmt = (n: number) => n.toLocaleString('fr-FR');
      return { numeraire_fcfa: fmt(list.reduce((n, a) => n + a.contribution, 0)), nature_fcfa: fmt(list.reduce((n, a) => n + (a.inKind ?? 0), 0)), autres_apports: 'aucun' };
    })() },
    declarant: person,
    signataire: person,
    mandant: person, associe_unique: business.country === 'BJ' ? {} : person, president: person, gerant: person, dirigeant: person, fondateur: business.country === 'BJ' ? {} : person,
    dirigeants: [person], associes: business.country === 'BJ' ? [] : (() => { const list = parseAssociates(d['associates']); const sv = Number(s('shareValue')) || undefined; const capN = Number(s('capital')) || undefined; return list && sv && !associatesError(list, capN, sv, form ?? '') ? shareAllocation(list, sv).map(a => ({ nom_complet: a.name, associ_: a.name, adresse: a.address, apport_fcfa: totalContribution(a).toLocaleString('fr-FR'), nature_apport: contributionText(a, n => n.toLocaleString('fr-FR')), nombre_parts: String(a.parts), parts: `${a.from} à ${a.to}`, nature_personne: 'Personne physique' })) : [{ ...person, associ_: manager, nature_personne: 'Personne physique' }]; })(),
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


/** Génère et archive les actes Word du parcours. En Côte d’Ivoire, les formulaires officiels CEPICI couvrent le reste ; ailleurs, projets à valider. */
export async function generateLibraryPack(db: SupabaseClient<any>, business: Business, record: RecordItem, actorName: string): Promise<string[]> {
  const d = record.data as Record<string, unknown>;
  const route = resolveRoute(String(d['legalForm'] ?? business.legalForm), (d['circuit'] as Circuit) || 'ssp', (d['contributionType'] as Contribution) || 'numeraire');
  const ci = business.country === 'CI';
  const { officialFormsForRoute, privateStemsForRoute } = await import('./cepiciForms');
  const { OSC_CATEGORY_BY_FORM } = await import('./osc');
  // In Côte d'Ivoire the official CEPICI forms (and the OSC forms for associations) replace the equivalent Sankofa models.
  const osc = ci && Boolean(OSC_CATEGORY_BY_FORM[String(d['legalForm'] ?? business.legalForm)]);
  // OHADA states in the CEPICI layout (cepiciFormat.ts): the localized CEPICI models replace the same Sankofa models.
  const { cepiciFormatCountry, formatFormsForRoute } = await import('./cepiciFormat');
  const fmt = cepiciFormatCountry(business.country);
  const stems = osc ? [] : ci ? privateStemsForRoute(route, officialFormsForRoute(route))
    : fmt ? privateStemsForRoute(route, formatFormsForRoute(route, business.country) as string[] as ReturnType<typeof officialFormsForRoute>)
    : route ? LIBRARY_ROUTES[route]?.private ?? [] : [];
  const data = libraryData(business, record, actorName);
  const { LIBRARY_TEMPLATES } = await import('./libraryTemplates.server');
  const { libraryTemplateAvailable } = await import('./nationalLaw');
  const { localizeDocx } = await import('./nationalLaw.server');
  const { docxToPdf } = await import('./docxPdf.server');
  // Each model (Word + PDF) is produced at the same time as the others; the version is allocated by the documents trigger.
  const store = async (name: string, bytes: Uint8Array, mime: string) => {
    const id = crypto.randomUUID(); const storagePath = `${business.id}/${id}`;
    const up = await db.storage.from('documents').upload(storagePath, bytes, { contentType: mime, upsert: false });
    if (up.error) throw new Error(`storage: ${up.error.message}`);
    const { error } = await db.from('documents').insert({ id, business_id: business.id, name, category: 'Formalisation', mime_type: mime, size: bytes.length, checksum: await sha(bytes), version: 1, storage_path: storagePath });
    if (error) throw new Error(`documents: ${error.message} (${LIBRARY_VERSION})`);
    return id;
  };
  const groups = await Promise.all(stems.map(async stem => {
    const b64 = LIBRARY_TEMPLATES[stem]; if (!b64 || !libraryTemplateAvailable(stem, business.country)) return [];
    // Adaptation nationale (OHADA) du modèle avant remplissage ; un modèle encore propre au droit ivoirien n'est pas produit.
    const local = localizeDocx(fromBase64(b64), business.country);
    if (local.residual.length) return [];
    const { content } = fillDocx(local.content, data);
    const name = `${ci ? PREPARED_ACT_PREFIX : 'Projet non officiel'} — ${templateTitle(stem)} — ${record.title}`.slice(0, 170) + '.docx';
    // Version PDF automatique à côté du Word modifiable.
    const pdfBytes = await docxToPdf(content, name.replace(/\.docx$/, ''), ci ? 'Acte préparé par SANKOFA ONE — Legalis Africa · à signer avant dépôt' : 'Projet non officiel préparé par SANKOFA ONE — à valider');
    return Promise.all([store(name, content, DOCX), store(name.replace(/\.docx$/, '.pdf'), pdfBytes, 'application/pdf')]);
  }));
  return groups.flat();
}
