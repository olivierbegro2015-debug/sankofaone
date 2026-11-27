// Activités réglementées : pièces supplémentaires selon l'activité déclarée, le pays et la forme juridique (browser-safe, partagé navigateur/serveur).
// Règle : on ne nomme une autorité ou une forme obligatoire que lorsqu'un texte communautaire la fixe (UMOA, COBAC, CIMA) ;
// ailleurs la pièce reste « autorisation de l'autorité compétente du pays », à confirmer, jamais un document inventé.
import { isOhadaCountry } from './countryForms';

export type RegulatedCategory = 'BANQUE' | 'MICROFINANCE' | 'ASSURANCE' | 'PHARMACIE' | 'SANTE' | 'TRANSPORT' | 'VOYAGE' | 'SECURITE' | 'BOISSONS' | 'BTP' | 'ENSEIGNEMENT' | 'IMMOBILIER' | 'MINES';
export type RegulatedRequirement = { category: RegulatedCategory; label: string; pieces: string[]; formError: string | null };

const UMOA = ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG'];
const CEMAC = ['CM', 'CF', 'CG', 'GA', 'GQ', 'TD'];
const CIMA = [...UMOA, ...CEMAC, 'KM'];
const INDIVIDUAL = ['EI', 'ENTREPRENANT'];

const RULES: { category: RegulatedCategory; label: string; words: RegExp; pieces: string[] }[] = [
  { category: 'MICROFINANCE', label: 'Microfinance', words: /micro-?finance|micro-?cr[ée]dit|\bsfd\b|tontine/i, pieces: ['Agrément du ministère chargé des Finances (système financier décentralisé)', 'Programme d’activité et prévisions financières sur 3 ans'] },
  { category: 'BANQUE', label: 'Banque ou établissement de crédit', words: /\bbanque|bancaire|[ée]tablissement de cr[ée]dit|transfert d.argent|monnaie [ée]lectronique/i, pieces: ['Agrément de l’autorité bancaire', 'Programme d’activité et plan d’affaires', 'Casier judiciaire et CV des dirigeants'] },
  { category: 'ASSURANCE', label: 'Assurance', words: /assuran|r[ée]assuran/i, pieces: ['Agrément de l’autorité de contrôle des assurances', 'Programme d’activité et traités de réassurance', 'Casier judiciaire des dirigeants'] },
  { category: 'PHARMACIE', label: 'Pharmacie', words: /pharmac|officine|m[ée]dicament/i, pieces: ['Diplôme de pharmacien', 'Inscription à l’Ordre des pharmaciens', 'Autorisation d’ouverture du ministère de la Santé'] },
  { category: 'SANTE', label: 'Santé', words: /clinique|cabinet m[ée]dical|centre de sant[ée]|laboratoire d.analyses|infirmerie|dentaire/i, pieces: ['Diplôme du responsable médical', 'Inscription à l’Ordre professionnel', 'Autorisation d’ouverture du ministère de la Santé'] },
  { category: 'TRANSPORT', label: 'Transport', words: /transport|taxi|fret|transit|logistique|d[ée]m[ée]nagement/i, pieces: ['Autorisation ou licence de transport du ministère des Transports', 'Cartes grises et assurances des véhicules'] },
  { category: 'VOYAGE', label: 'Agence de voyages', words: /agence de voyage|billetterie|tour-?op[ée]rat|tourisme/i, pieces: ['Licence d’agence de voyages du ministère du Tourisme', 'Garantie financière ou caution bancaire'] },
  { category: 'SECURITE', label: 'Sécurité privée', words: /gardiennage|s[ée]curit[ée] priv[ée]e|vigile|surveillance/i, pieces: ['Agrément du ministère de l’Intérieur', 'Casier judiciaire des dirigeants'] },
  { category: 'BOISSONS', label: 'Débit de boissons', words: /bar\b|maquis|d[ée]bit de boissons|boissons alcool|cave|night-?club|bo[iî]te de nuit/i, pieces: ['Licence ou autorisation de débit de boissons', 'Casier judiciaire de l’exploitant'] },
  { category: 'BTP', label: 'Bâtiment et travaux publics', words: /\bbtp\b|b[âa]timent|travaux publics|g[ée]nie civil|construction/i, pieces: ['Agrément ou classification BTP du ministère de la Construction', 'Diplômes et CV du personnel technique'] },
  { category: 'ENSEIGNEMENT', label: 'Enseignement privé', words: /[ée]cole|enseignement|cr[èe]che|formation professionnelle|universit/i, pieces: ['Autorisation d’ouverture du ministère de l’Éducation ou de la Formation', 'Diplômes du directeur des études'] },
  { category: 'IMMOBILIER', label: 'Promotion ou agence immobilière', words: /promotion immobili|promoteur|agence immobili|agent immobili/i, pieces: ['Agrément ou carte professionnelle immobilière', 'Garantie financière, si exigée'] },
  { category: 'MINES', label: 'Mines et carrières', words: /\bmine|minier|carri[èe]re|orpaill/i, pieces: ['Permis ou autorisation d’exploitation du ministère des Mines', 'Étude d’impact environnemental'] },
];

/** Forme imposée par un texte communautaire ; null si la forme convient ou si aucun texte n'est retenu. */
function formErrorFor(category: RegulatedCategory, country: string, form: string): string | null {
  const c = country.toUpperCase();
  if (category === 'BANQUE' && (UMOA.includes(c) || CEMAC.includes(c)) && form !== 'SA') return 'Une banque doit être une SA (loi bancaire UMOA / COBAC).';
  if (category === 'ASSURANCE' && CIMA.includes(c) && form !== 'SA') return 'Une compagnie d’assurance doit être une SA (Code CIMA).';
  if (category === 'MICROFINANCE' && UMOA.includes(c) && !['SA', 'SARL', 'SCOOPS', 'COOP-CA'].includes(form)) return 'Une institution de microfinance doit être une SA, une SARL ou une coopérative (loi UMOA sur les SFD).';
  if ((category === 'BANQUE' || category === 'ASSURANCE') && INDIVIDUAL.includes(form)) return 'Cette activité ne peut pas être exercée en entreprise individuelle.';
  return null;
}

function authorityPiece(category: RegulatedCategory, country: string, piece: string): string {
  const c = country.toUpperCase();
  if (category === 'BANQUE' && UMOA.includes(c)) return 'Agrément de la Commission bancaire de l’UMOA (dossier déposé au ministère des Finances)';
  if (category === 'BANQUE' && CEMAC.includes(c)) return 'Agrément de la COBAC (avis conforme) et du ministère des Finances';
  if (category === 'ASSURANCE' && CIMA.includes(c)) return 'Agrément du ministre des Finances après avis de la CRCA (Code CIMA)';
  return piece;
}

/** Pièces supplémentaires pour l'activité déclarée ; liste vide si l'activité n'est pas reconnue comme réglementée. */
export function regulatedRequirements(activity: string, country: string, form: string): RegulatedRequirement[] {
  if (!activity.trim()) return [];
  const company = !INDIVIDUAL.includes(form);
  const seen = new Set<RegulatedCategory>();
  const out: RegulatedRequirement[] = [];
  for (const r of RULES) {
    if (!r.words.test(activity)) continue;
    if (r.category === 'BANQUE' && seen.has('MICROFINANCE')) continue;
    seen.add(r.category);
    const pieces = r.pieces.map((p, i) => (i === 0 ? authorityPiece(r.category, country, p) : p))
      .map(p => (company ? p : p.replace(/ des dirigeants$/, ' de l’entrepreneur').replace(/du responsable médical|du directeur des études|du personnel technique/, 'de l’entrepreneur')));
    if (company && ['PHARMACIE', 'SANTE'].includes(r.category)) pieces.push('Le professionnel diplômé doit être associé ou dirigeant : joindre sa pièce d’identité');
    if (!isOhadaCountry(country)) pieces.push('Liste exacte à confirmer auprès de l’autorité nationale compétente');
    out.push({ category: r.category, label: r.label, pieces, formError: formErrorFor(r.category, country, form) });
  }
  return out;
}

/** Premier blocage de forme juridique, pour refuser l'envoi côté serveur. */
export function regulatedFormError(activity: string, country: string, form: string): string | null {
  return regulatedRequirements(activity, country, form).find(r => r.formError)?.formError ?? null;
}
