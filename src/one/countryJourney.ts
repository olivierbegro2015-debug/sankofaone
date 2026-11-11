// Browser-safe per-country creation journey and « À la fin, je reçois » list.
// The 5 Sankofa steps stay the same everywhere (simplification); their details follow each country's law.
// Official documents are always issued by the national authority; Sankofa prepares and follows the file.
import { countryPack, NATIONAL_FORMALIZATION } from './countries';
import { fiscalId } from './fiscalId';
import { L, currentAppLang } from './appI18n';
import './journeyTerms';

export type ReceiveDoc = { label: string; sub?: string; option?: boolean };
export type JourneyDetail = { title: string; sub: string };

/** National registry certificate and constitutive act names, where the national law differs from OHADA. */
const NATIONAL: Record<string, { registry: string; statutes: string; extra?: string; id?: string }> = {
  NG: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'NIN ou passeport' },
  GH: { registry: 'Certificate of Incorporation', statutes: 'Company constitution', id: 'Ghana Card' },
  KE: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles', id: 'Carte d’identité ou passeport' },
  ZA: { registry: 'Registration certificate', statutes: 'Memorandum of Incorporation', id: 'ID ou passeport' },
  EG: { registry: 'Registre de commerce', statutes: 'Contrat constitutif' },
  MA: { registry: 'Registre de commerce', statutes: 'Statuts', extra: 'Certificat négatif OMPIC' },
  TN: { registry: 'Extrait du Registre national des entreprises', statutes: 'Statuts', extra: 'Publication au JORT' },
  DZ: { registry: 'Extrait du registre de commerce CNRC', statutes: 'Statuts notariés', extra: 'Publication au BOAL' },
  AO: { registry: 'Certidão do registo comercial', statutes: 'Estatutos', extra: 'Publicação no Diário da República' },
  MZ: { registry: 'Certidão do registo', statutes: 'Estatutos', extra: 'Publicação no Boletim da República' },
  CV: { registry: 'Registo comercial', statutes: 'Estatutos' },
  ST: { registry: 'Certidão do registo comercial', statutes: 'Estatutos' },
  LY: { registry: 'Extrait du registre de commerce', statutes: 'Statuts' },
  MR: { registry: 'Extrait du registre du commerce', statutes: 'Statuts' },
  DJ: { registry: 'Extrait du registre du commerce et des sociétés', statutes: 'Statuts' },
  BI: { registry: 'Extrait du registre de commerce et des sociétés', statutes: 'Statuts' },
  MG: { registry: 'Extrait du registre du commerce et des sociétés', statutes: 'Statuts', extra: 'Carte statistique' },
  LR: { registry: 'Business Registration Certificate', statutes: 'Articles of Incorporation', id: 'ID ou passeport' },
  SL: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
  GM: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
  TZ: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'NIDA ou passeport' },
  UG: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'National ID ou passeport' },
  RW: { registry: 'Certificate of Domestic Company Registration', statutes: 'Articles of Association', id: 'ID ou passeport' },
  ET: { registry: 'Commercial Registration Certificate', statutes: 'Memorandum & Articles of Association', extra: 'Trade licence', id: 'ID ou passeport' },
  ER: { registry: 'Business licence', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
  SO: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
  SS: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
  SD: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
  ZM: { registry: 'Certificate of Incorporation', statutes: 'Articles of Association', id: 'NRC ou passeport' },
  ZW: { registry: 'Certificate of Incorporation', statutes: 'Articles of Association', id: 'ID ou passeport' },
  MW: { registry: 'Certificate of Incorporation', statutes: 'Company constitution', id: 'ID ou passeport' },
  NA: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
  BW: { registry: 'Certificate of Incorporation', statutes: 'Company constitution', id: 'Omang ou passeport' },
  LS: { registry: 'Certificate of Incorporation', statutes: 'Articles of Incorporation', id: 'ID ou passeport' },
  SZ: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
  MU: { registry: 'Certificate of Incorporation', statutes: 'Company constitution', extra: 'Business Registration Number', id: 'ID ou passeport' },
  SC: { registry: 'Certificate of Incorporation', statutes: 'Memorandum & Articles of Association', id: 'ID ou passeport' },
};

/** « Mon NIF », « Ma carte fiscale »… : possessive agreed with the identifier's name, then translated as a whole when possible. */
const OWN_TAX: Record<string, string> = { 'Carte fiscale': 'Ma carte fiscale', 'Matricule fiscal': 'Mon matricule fiscal', 'Numéro fiscal': 'Mon numéro fiscal', 'Numéro fiscal SARS': 'Mon numéro fiscal SARS' };
function ownTax(short: string): string {
  const fr = OWN_TAX[short];
  if (!fr) return `${L('Mon')} ${short}`;
  return L(fr);
}

/** Short name of the national filing desk, without parentheses (« Corporate Affairs Commission (CAC) » → « CAC »). */
/** Raw national labels (registry, statutes, extra, ID) used by the journey and receive lists. */
export const nationalJourneyLabels = (code: string): string[] => { const n = NATIONAL[code]; return n ? [n.registry, n.statutes, n.extra, n.id].filter((x): x is string => Boolean(x)) : []; };

/** Filing desk where the acronym in the authority name is not the desk that registers the company. */
const DESK: Record<string, string> = {
  MA: 'CRI', // OMPIC only issues the name certificate; companies are created through the regional investment centres.
  TG: 'CFE', ER: 'Ministère du Commerce', SO: 'Registre des sociétés',
};
/** National steps done BEFORE the constitutive act (shown in « Ma structure »); other extras come at the end. */
const BEFORE_STATUTES = new Set(['MA']);

export function authorityShort(code: string): string {
  if (DESK[code]) return L(DESK[code]!);
  const a = NATIONAL_FORMALIZATION[code]?.authority;
  if (!a) return L('registre national');
  const acronym = a.match(/\(([^)]+)\)/)?.[1];
  if (acronym) return acronym;
  const first = a.split(' · ')[0]!.trim();
  return first.length > 24 ? L('guichet unique') : first;
}

/** What the entrepreneur holds at the end, per country. */
export function receiveDocs(code = 'CI'): ReceiveDoc[] {
  const tax = fiscalId(code);
  const end: ReceiveDoc[] = [{ label: 'Mon dossier numérique' }, { label: 'Un accompagnement après la création' }];
  if (code === 'CI') return [
    { label: 'Mon RCCM', sub: 'Registre du commerce et du crédit mobilier' },
    { label: 'Mes statuts' },
    { label: 'Mon contrat de bail enregistré' },
    { label: 'Mon avis de constitution' },
    { label: 'Mon certificat IDU', sub: 'Identifiant unique de l’entreprise' },
    { label: 'Ma DFE et mon NCC', sub: 'Déclaration fiscale d’existence · Numéro de compte contribuable', option: true },
    { label: 'Mon code import-export', option: true },
    ...end,
  ];
  const n = NATIONAL[code];
  if (n) return [
    { label: n.registry, sub: authorityShort(code) },
    { label: n.statutes },
    ...(n.extra ? [{ label: n.extra }] : []),
    { label: ownTax(tax.short), sub: L(tax.name) },
    ...end,
  ];
  if (countryPack(code)?.ohada) return [
    { label: 'Mon RCCM', sub: 'Registre du commerce et du crédit mobilier' },
    { label: 'Mes statuts' },
    { label: 'Mon contrat de bail ou ma domiciliation' },
    { label: 'Mon avis de constitution' },
    { label: ownTax(tax.short), sub: L(tax.name) },
    ...end,
  ];
  return [
    { label: 'Mon certificat d’immatriculation', sub: authorityShort(code) },
    { label: 'Mes statuts' },
    { label: ownTax(tax.short), sub: L(tax.name) },
    ...end,
  ];
}

/** The 5 simplified Sankofa steps, with details matching each country's creation law. */
export function journeyDetails(code = 'CI'): JourneyDetail[] {
  const n = NATIONAL[code];
  const ohada = Boolean(countryPack(code)?.ohada);
  const tax = L(fiscalId(code).short);
  const desk = authorityShort(code);
  const before = n?.extra && BEFORE_STATUTES.has(code) ? n.extra : null;
  const after = n?.extra && !BEFORE_STATUTES.has(code) ? n.extra : null;
  // OHADA (AUDCG art. 44): identity document of the declarant; statutes and proof of the seat.
  const structure = code === 'CI' ? L('statuts et bail préparés')
    : n ? [before, n.statutes].filter((x): x is string => Boolean(x)).map(x => L(x)).join(' · ')
    : L(ohada ? 'statuts et justificatif du siège' : 'statuts préparés');
  const end = code === 'CI' ? L('RCCM, IDU, avis de constitution')
    : n ? [n.registry, after].filter((x): x is string => Boolean(x)).map(x => L(x)).concat(tax).join(' · ')
    : ohada ? `${L('RCCM et')} ${tax}` : `${L('immatriculation et')} ${tax}`;
  return [
    { title: 'Mon activité', sub: 'quelques choix' },
    { title: 'Mes infos', sub: L(code === 'CI' || ohada ? 'CNI ou passeport' : n?.id ?? 'pièce d’identité') },
    { title: 'Ma structure', sub: n ? `${L('préparation')}${currentAppLang() === 'fr' ? ' : ' : ': '}${structure}` : structure },
    { title: 'Je valide', sub: `${L('dépôt')} · ${L(desk)}` },
    { title: 'Mon entreprise', sub: end },
  ];
}
