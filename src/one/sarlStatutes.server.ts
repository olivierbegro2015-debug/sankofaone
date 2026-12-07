import { beninStatuteData, type BeninStatuteInput } from './beninCreation';
import { GABON_CREATION_SOURCES, gabonTemplatesAllowed } from './gabonCreation';
import { CONGO_CREATION_SOURCES, congoTemplatesAllowed } from './congoCreation';
import { NIGER_CREATION_SOURCES, nigerTemplatesAllowed } from './nigerCreation';

export type StatuteParagraph = { text: string; heading?: boolean; title?: boolean };
const DOTS = '…………………………………………';
export const STATUTE_LEGAL_STATUS = 'MODÈLE VALIDÉ PAR BEGRO Olivier (Legalis Africa) le 24/11/2026 — PROJET NON OFFICIEL : ni certifié, ni enregistré, ni déposé ; à compléter, signer puis déposer au guichet officiel. Aucune preuve bancaire n’est produite par SANKOFA ONE.';

type Pack = { republic: string; allowed: () => boolean; basis: string; source: string; capital: string[]; deposit: string; after: string };
const PACKS: Record<string, Pack> = {
  GA: { republic: 'République gabonaise', allowed: gabonTemplatesAllowed, basis: 'Base : Acte uniforme révisé relatif au droit des sociétés commerciales et du GIE du 30 janvier 2014 ; guide officiel de création ANPI-Gabon (édition novembre 2026).', source: GABON_CREATION_SOURCES.anpiGuide,
    capital: ['Le capital social est librement fixé par les présents statuts (guide ANPI-Gabon, tableau 1.3).'],
    deposit: 'Les fonds sont déposés au nom de la société en formation ; le certificat bancaire ou la déclaration notariée réellement délivré(e) est joint(e) au dossier.',
    after: 'Les statuts établis sous seing privé doivent être préalablement certifiés par le Service juridique de l’ANPI-Gabon, puis enregistrés auprès de la DGI.' },
  CG: { republic: 'République du Congo', allowed: congoTemplatesAllowed, basis: 'Base : Acte uniforme révisé relatif au droit des sociétés commerciales et du GIE du 30 janvier 2014 ; décret n° 2017-41 du 28 mars 2017, articles 2 à 7.', source: CONGO_CREATION_SOURCES.decree201741,
    capital: ['Le capital social est librement fixé par les associés (décret n° 2017-41, art. 4). Il est divisé en parts égales d’une valeur nominale d’au moins 5 000 FCFA (art. 5).'],
    deposit: 'Les fonds sont déposés immédiatement auprès d’une banque ou d’un établissement de microfinance agréé, au compte de la société en formation (art. 6) ; le récépissé réel est joint, avec la déclaration de régularité et de conformité des fondateurs (art. 7).',
    after: 'Les statuts peuvent être établis sous seing privé ou par acte notarié (art. 2) ; ils sont déposés à l’ACPCE.' },
  NE: { republic: 'République du Niger', allowed: nigerTemplatesAllowed, basis: 'Base : Acte uniforme révisé relatif au droit des sociétés commerciales et du GIE du 30 janvier 2014 ; démarches de la Maison de l’Entreprise (actes sous seing privé autorisés).', source: NIGER_CREATION_SOURCES.mde,
    capital: ['Le capital social est fixé par les associés dans le respect de l’Acte uniforme.'],
    deposit: 'Les fonds sont déposés au nom de la société en formation ; la preuve de versement bancaire (ou la DNSV notariée) réellement délivrée est jointe au dossier.',
    after: 'Les statuts sous seing privé sont établis en quatre exemplaires originaux et déposés à la Maison de l’Entreprise.' },
};
export const statuteCountries = () => Object.keys(PACKS).filter(c => PACKS[c]!.allowed());

/** SARL/SARLU statutes for Gabon, Congo and Niger: lawyer-validated model, still a non-official draft. */
export function sarlStatuteParagraphs(code: string, input: BeninStatuteInput): StatuteParagraph[] | null {
  const pk = PACKS[code.toUpperCase()];
  const v = beninStatuteData(input);
  if (!pk || !pk.allowed() || !v) return null;
  const one = v.singleMember;
  const out: StatuteParagraph[] = [];
  const add = (text: string) => out.push({ text });
  let n = 1;
  const article = (title: string, ...texts: string[]) => { out.push({ text: `ARTICLE ${n++} — ${title}`, heading: true }); texts.forEach(add); };
  out.push({ text: `STATUTS — SARL ${one ? 'UNIPERSONNELLE' : 'PLURIPERSONNELLE'}`, title: true });
  add(STATUTE_LEGAL_STATUS);
  add(`${pk.republic} — acte sous seing privé`);
  add(pk.basis);
  add(`Source officielle : ${pk.source}`);
  add(`L’an ${DOTS}, le ${DOTS}.`);
  add(one ? `Je soussigné, associé unique : ${DOTS}.` : `Nous soussignés, associés dont la liste complète est à renseigner : ${DOTS}.`);
  add(`Identité, domicile, nationalité, naissance, pièce d’identité et situation matrimoniale de chaque associé : ${DOTS}.`);
  article('FORME', `Il est constitué une société à responsabilité limitée ${one ? 'unipersonnelle' : 'pluripersonnelle'}, régie par l’Acte uniforme précité, les textes en vigueur en ${pk.republic} et les présents statuts.`);
  article('OBJET SOCIAL', `La société a pour objet : ${v.purpose ?? DOTS}.`, 'Et plus généralement toutes opérations se rattachant à cet objet, sous réserve des autorisations requises pour une activité réglementée.');
  article('DÉNOMINATION', `La société prend la dénomination : ${v.companyName ?? DOTS}.`, 'Les actes destinés aux tiers portent la dénomination, la mention SARL, le capital, le siège et le numéro RCCM après sa délivrance.');
  article('SIÈGE SOCIAL', `Le siège social est fixé à : ${v.seat ?? DOTS}.`);
  article('DURÉE', 'La durée est fixée à 99 années à compter de l’immatriculation au RCCM, sauf prorogation ou dissolution anticipée.');
  article('APPORTS', `Apports en numéraire prévus : ${v.plannedCashContribution ?? DOTS}.`, `Apports en nature ou en industrie, s’il y a lieu : ${DOTS}.`);
  article('CAPITAL SOCIAL ET PARTS', `Le capital social déclaré est fixé à ${v.declaredCapital ?? DOTS}.`, ...pk.capital, `Nombre de parts : ${DOTS} ; valeur nominale : ${DOTS} ; répartition : ${DOTS}.`, pk.deposit, `Établissement dépositaire et référence du justificatif : ${DOTS}.`);
  article('CESSION DES PARTS', 'Les cessions sont constatées par écrit et rendues opposables selon l’article 317 de l’Acte uniforme.', one ? 'Les parts de l’associé unique se transmettent librement.' : 'La cession à un tiers exige le consentement de la majorité des associés non cédants représentant les trois quarts des parts, déduction faite de celles du cédant (art. 319 et s.).');
  article('GÉRANCE', `La société est gérée par une ou plusieurs personnes physiques, associées ou non. Premier gérant proposé : ${v.proposedManager ?? DOTS}.`, 'Ses pouvoirs envers les tiers et les associés sont ceux prévus par l’Acte uniforme.');
  article(one ? 'DÉCISIONS DE L’ASSOCIÉ UNIQUE' : 'DÉCISIONS COLLECTIVES', one ? 'L’associé unique prend les décisions relevant de la collectivité des associés, constatées par procès-verbaux.' : 'Les décisions modifiant les statuts sont extraordinaires ; les autres sont ordinaires, selon les règles de l’Acte uniforme.');
  article('EXERCICE SOCIAL', `L’exercice commence le 1er janvier et finit le 31 décembre ; clôture du premier exercice : ${DOTS}.`);
  article('RÉSULTATS', 'La réserve légale reçoit 10 % du bénéfice jusqu’au cinquième du capital ; le solde suit les règles de l’Acte uniforme.');
  article('FORMALITÉS', pk.after);
  add(`Fait à ${v.city ?? DOTS}, le ${DOTS}, en ${code.toUpperCase() === 'NE' ? 'quatre' : DOTS} exemplaires.`);
  add(one ? `Signature de l’associé unique : ${DOTS}.` : `Signatures de tous les associés : ${DOTS}.`);
  return out;
}
