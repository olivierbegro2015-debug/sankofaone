// Browser-safe per-country creation journey and « À la fin, je reçois » list.
// The 5 Sankofa steps stay the same everywhere (simplification); their details follow each country's law.
// Official documents are always issued by the national authority; Sankofa prepares and follows the file.
import { countryPack, NATIONAL_FORMALIZATION } from './countries';
import { fiscalId } from './fiscalId';
import { L } from './appI18n';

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
};

/** Short name of the national filing desk, without parentheses (« Corporate Affairs Commission (CAC) » → « CAC »). */
export function authorityShort(code: string): string {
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
    { label: `${L('Mon')} ${tax.short}`, sub: L(tax.name) },
    ...end,
  ];
  if (countryPack(code)?.ohada) return [
    { label: 'Mon RCCM', sub: 'Registre du commerce et du crédit mobilier' },
    { label: 'Mes statuts' },
    { label: 'Mon contrat de bail ou ma domiciliation' },
    { label: 'Mon avis de constitution' },
    { label: `${L('Mon')} ${tax.short}`, sub: L(tax.name) },
    ...end,
  ];
  return [
    { label: 'Mon certificat d’immatriculation', sub: authorityShort(code) },
    { label: 'Mes statuts' },
    { label: `${L('Mon')} ${tax.short}`, sub: L(tax.name) },
    ...end,
  ];
}

/** The 5 simplified Sankofa steps, with details matching each country's creation law. */
export function journeyDetails(code = 'CI'): JourneyDetail[] {
  const n = NATIONAL[code];
  const ohada = Boolean(countryPack(code)?.ohada);
  const tax = fiscalId(code).short;
  const desk = authorityShort(code);
  return [
    { title: 'Mon activité', sub: 'quelques choix' },
    { title: 'Mes infos', sub: L(code === 'CI' ? 'CNI ou passeport' : n?.id ?? 'pièce d’identité') },
    { title: 'Ma structure', sub: n ? `${n.statutes} · ${L('préparés')}` : L(ohada ? 'statuts et bail préparés' : 'statuts préparés') },
    { title: 'Je valide', sub: `${L('dépôt')} · ${desk}` },
    { title: 'Mon entreprise', sub: code === 'CI' ? L('RCCM, IDU, avis de constitution') : n ? n.registry : ohada ? `${L('RCCM et')} ${tax}` : `${L('immatriculation et')} ${tax}` },
  ];
}
