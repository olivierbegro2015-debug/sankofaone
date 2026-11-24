import { beninStatuteData, BENIN_CREATION_SOURCES, type BeninStatuteInput } from './beninCreation';

export type BeninParagraph = { text: string; heading?: boolean; title?: boolean };
const DOTS = '…………………………………………';
/** Adaptation of the actual SARL/SUARL annexes (pp. 6-16), not an official APIEx-generated statute. */
export function beninStatuteParagraphs(input: BeninStatuteInput): BeninParagraph[] | null {
  const v = beninStatuteData(input);
  if (!v) return null;
  const out: BeninParagraph[] = [];
  const add = (text: string) => out.push({ text });
  const article = (number: number, title: string, ...texts: string[]) => {
    out.push({ text: `ARTICLE ${number} — ${title}`, heading: true });
    texts.forEach(add);
  };
  out.push({ text: `STATUTS — SARL ${v.singleMember ? 'UNIPERSONNELLE' : 'PLURIPERSONNELLE'}`, title: true });
  add('PROJET NON OFFICIEL — à compléter et faire valider avant signature et dépôt');
  add('République du Bénin — acte sous seing privé');
  add('Base : Acte uniforme révisé relatif au droit des sociétés commerciales et du GIE du 30 janvier 2014 ; décret n° 2014-220 du 26 mars 2014, articles 2, 3 et 6 à 9 et statuts-types annexés.');
  add(`Source officielle : ${BENIN_CREATION_SOURCES.decree}`);
  add(`L’an ${DOTS}, le ${DOTS}.`);
  add(v.singleMember ? `Je soussigné, associé unique : ${DOTS}.` : `Nous soussignés, associés dont la liste complète est à renseigner : ${DOTS}.`);
  add(`Identité, domicile, nationalité, naissance, pièce d’identité et situation matrimoniale de chaque associé : ${DOTS}.`);
  article(1, 'FORME', `Il est constitué une société à responsabilité limitée ${v.singleMember ? 'unipersonnelle' : 'pluripersonnelle'}, régie par l’Acte uniforme précité, les textes en vigueur en République du Bénin et les présents statuts.`);
  article(2, 'OBJET SOCIAL', `La société a pour objet en République du Bénin et à l’étranger : ${v.purpose ?? DOTS}.`, 'Et, plus généralement, toutes opérations se rattachant directement ou indirectement à cet objet et susceptibles d’en faciliter la réalisation, sous réserve des autorisations requises pour une activité réglementée.');
  article(3, 'DÉNOMINATION', `La société prend la dénomination : ${v.companyName ?? DOTS}. Sigle, s’il y a lieu : ${DOTS}.`, 'Les actes destinés aux tiers portent la dénomination, la mention SARL, le capital social, le siège et le numéro d’immatriculation au RCCM après sa délivrance.');
  article(4, 'SIÈGE SOCIAL', `Le siège social est fixé à : ${v.seat ?? DOTS}.`, v.singleMember ? 'Tout transfert est décidé par l’associé unique, qui modifie les statuts en conséquence.' : 'Tout transfert est décidé par une décision collective extraordinaire des associés ; les statuts sont modifiés en conséquence.');
  article(5, 'DURÉE', 'La durée est fixée à 99 années à compter de l’immatriculation au RCCM, sauf prorogation ou dissolution anticipée.');
  article(6, 'APPORTS',
    `Apports prévus en numéraire, à confirmer et répartir entre les apporteurs : ${v.plannedCashContribution ?? DOTS}.`,
    `Apports en nature, s’il y a lieu : identité de l’apporteur, description, évaluation, titres remis et contrôle requis : ${DOTS}.`,
    `Apports en industrie, s’il y a lieu : apporteur, nature et durée des prestations, droits attribués : ${DOTS}. Ils ne concourent pas à la formation du capital social.`,
    `Tableau complet des apports, bénéficiaires d’avantages particuliers et titres remis : ${DOTS}.`);
  article(7, 'CAPITAL SOCIAL ET PARTS',
    `Le capital social déclaré dans ce projet est fixé à ${v.declaredCapital ?? DOTS}, librement déterminé conformément à l’article 6 du décret n° 2014-220.`,
    `Il est divisé en parts de valeur nominale égale. Nombre de parts : ${DOTS} ; valeur nominale : ${DOTS} ; souscription et répartition entre les associés : ${DOTS}.`,
    `Libération effective : montant ${DOTS}, date ${DOTS}. Les fonds sont déposés au nom de la société en formation auprès d’une banque ou d’un établissement de crédit ou de microfinance dûment agréé (article 7).`,
    `Établissement dépositaire : ${DOTS}. Référence et date du récépissé de versement : ${DOTS}. Ces mentions sont à compléter à partir du récépissé réellement délivré, qui constate la libération et le dépôt (article 8).`);
  article(8, 'CESSION ET TRANSMISSION DES PARTS',
    'Les cessions entre vifs sont constatées par écrit et rendues opposables à la société selon les formalités de l’article 317 de l’Acte uniforme.',
    v.singleMember ? 'Les parts sont librement transmises au conjoint, aux ascendants ou descendants de l’associé unique ou à des tiers étrangers à la société, selon le statut-type annexé.' : 'La cession à un tiers non associé exige le consentement de la majorité des associés non cédants représentant les trois quarts du capital, déduction faite des parts du cédant, suivant les articles 319 et suivants de l’Acte uniforme.');
  article(9, 'GÉRANCE', 'La société est gérée par une ou plusieurs personnes physiques, associées ou non, nommées dans les statuts ou par acte postérieur. Le mandat prévu par le statut-type est de quatre ans, renouvelable.', `Premier gérant proposé : ${v.proposedManager ?? DOTS}. Acceptation, identité complète et date de prise de fonctions : ${DOTS}.`);
  article(10, 'POUVOIRS DE LA GÉRANCE', 'Les pouvoirs de la gérance envers les tiers et les associés sont ceux prévus par la loi. Des mandataires peuvent être constitués pour des objets déterminés. Les conventions réglementées et les conventions interdites restent soumises à l’Acte uniforme.');
  let next = 11;
  if (!v.singleMember) article(next++, 'RÉVOCATION ET DÉMISSION', 'Le gérant est révocable par les associés représentant plus de la moitié des parts sociales. Une démission sans motifs légitimes peut donner lieu à dommages et intérêts selon le statut-type annexé.');
  article(next++, v.singleMember ? 'DÉCISIONS DE L’ASSOCIÉ UNIQUE' : 'DÉCISIONS COLLECTIVES',
    v.singleMember ? 'L’associé unique prend les décisions ordinaires et extraordinaires relevant de la collectivité des associés. Il statue sur les comptes et l’affectation du résultat dans les six mois de la clôture ; les décisions sont constatées par procès-verbaux conservés.' : 'Les décisions modifiant les statuts et l’agrément des cessionnaires sont extraordinaires ; les autres décisions sont ordinaires. Les modalités de consultation et de vote respectent l’Acte uniforme.');
  article(next++, 'EXERCICE SOCIAL', 'L’exercice social commence le 1er janvier et finit le 31 décembre. Le premier exercice commence à l’immatriculation ; sa date de clôture est à compléter : ' + DOTS + '.');
  article(next++, 'RÉSERVES ET RÉSULTATS', 'Après imputation des pertes antérieures et des réserves requises, le bénéfice distribuable suit les règles de l’Acte uniforme. La réserve légale reçoit 10 % jusqu’à atteindre le cinquième du capital ; le prélèvement reprend si elle devient inférieure à ce seuil.', v.singleMember ? 'Le bénéfice disponible revient à l’associé unique, sous réserve des restrictions légales de distribution ; les pertes sont imputées ou reportées.' : 'Le bénéfice disponible est réparti proportionnellement aux parts, sous réserve des restrictions légales de distribution ; les pertes sont imputées ou reportées.');
  article(next, 'ÉLECTION DE DOMICILE', 'Pour l’exécution des présentes, domicile est élu au siège social.');
  add(`Fait à ${v.city ?? DOTS}, le ${DOTS}.`);
  add(v.singleMember ? `Signature de l’associé unique : ${DOTS}.` : `Signatures de tous les associés : ${DOTS}.`);
  return out;
}