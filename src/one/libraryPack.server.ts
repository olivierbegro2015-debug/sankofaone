import type { SupabaseClient } from '@supabase/supabase-js';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import type { Business, RecordItem } from './types';
import { LIBRARY_ROUTES, LIBRARY_VERSION, resolveRoute, templateTitle, type Circuit, type Contribution } from './cepiciLibrary';

const BLANK = '____________________';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
// Modèles Word de la bibliothèque (projets NON OFFICIELS), chargés à la demande côté serveur.
const templates = import.meta.glob('./library/*.docx', { query: '?inline', import: 'default' }) as Record<string, () => Promise<string>>;

const LEGAL_FORM_NAMES: Record<string, string> = { EI: 'Entreprise individuelle', SARLU: 'SARL unipersonnelle', SARL: 'SARL', SASU: 'SAS unipersonnelle', SAS: 'SAS', SA: 'Société anonyme', SCOOPS: 'Société coopérative simplifiée', 'COOP-CA': 'Société coopérative avec conseil d’administration', ASSOCIATION: 'Association', ONG: 'ONG', FONDATION: 'Fondation' };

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
  return {
    organisation: { denomination: name, forme: LEGAL_FORM_NAMES[form ?? ''] ?? form, objet: s('activity') ?? business.activity, capital_fcfa: capital, sigle: undefined },
    societe: { denomination: name, forme: LEGAL_FORM_NAMES[form ?? ''] ?? form, objet: s('activity') ?? business.activity, capital_fcfa: capital, siege: s('address'), duree: '99 ans' },
    siege: { adresse_complete: s('address'), commune: city, ville: city },
    mandant: person, associe_unique: person, president: person, gerant: person, dirigeant: person, fondateur: person,
    dirigeants: [person], associes: [{ ...person, nature_personne: 'Personne physique' }],
    preneur: { nom: name, forme: form, representant: manager },
    local: { activite: s('activity') ?? business.activity, adresse: s('address') },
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

export function fillDocx(bytes: Uint8Array, data: unknown): { content: Uint8Array; missing: string[] } {
  const missing = new Set<string>();
  const doc = new Docxtemplater(new PizZip(bytes), {
    delimiters: { start: '{{', end: '}}' }, paragraphLoop: true, linebreaks: true,
    parser: (tag: string) => ({ get: (scope: unknown) => { if (tag === '.') return scope; const v = resolvePath(scope, tag); if (v === undefined || v === '') { missing.add(tag.trim()); return BLANK; } return v; } }),
    nullGetter: () => BLANK,
  });
  doc.render(data);
  return { content: doc.getZip().generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array, missing: [...missing] };
}

async function sha(bytes: Uint8Array) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource)), b => b.toString(16).padStart(2, '0')).join(''); }
function fromDataUrl(url: string) { const bin = atob(url.slice(url.indexOf(',') + 1)); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }

/** Génère et archive les projets Word du parcours (non officiels, à valider). Les formulaires officiels CEPICI restent à télécharger depuis l’autorité. */
export async function generateLibraryPack(db: SupabaseClient<any>, business: Business, record: RecordItem, actorName: string): Promise<string[]> {
  const d = record.data as Record<string, unknown>;
  const route = resolveRoute(String(d['legalForm'] ?? business.legalForm), (d['circuit'] as Circuit) || 'ssp', (d['contributionType'] as Contribution) || 'numeraire');
  const stems = route ? LIBRARY_ROUTES[route]?.private ?? [] : [];
  const data = libraryData(business, record, actorName);
  const ids: string[] = [];
  for (const stem of stems) {
    const load = templates[`./library/${stem}.docx`]; if (!load) continue;
    const { content } = fillDocx(fromDataUrl(await load()), data);
    const id = crypto.randomUUID(); const storagePath = `${business.id}/${id}`;
    const name = `Projet non officiel — ${templateTitle(stem)} — ${record.title}`.slice(0, 170) + '.docx';
    const up = await db.storage.from('documents').upload(storagePath, content, { contentType: DOCX, upsert: false });
    if (up.error) throw new Error(`storage: ${up.error.message}`);
    const { data: last } = await db.from('documents').select('version').eq('business_id', business.id).eq('name', name).order('version', { ascending: false }).limit(1).maybeSingle();
    const { error } = await db.from('documents').insert({ id, business_id: business.id, name, category: 'Formalisation', mime_type: DOCX, size: content.length, checksum: await sha(content), version: Number(last?.version ?? 0) + 1, storage_path: storagePath });
    if (error) throw new Error(`documents: ${error.message} (${LIBRARY_VERSION})`);
    ids.push(id);
  }
  return ids;
}
