// Lot C1 : actes automatiques des modifications d'entreprise (SARL / SARLU), produits en projet après le paiement des honoraires.
// Socle : Acte uniforme OHADA révisé relatif au droit des sociétés commerciales (AUSCGIE, 30 janvier 2014), applicable
// directement dans chaque État partie, avec les lois nationales non contraires (art. 1 al. 3). Chaque majorité citée a été
// relue sur le texte : art. 14 à 18 (dénomination), 19 à 22 (objet), 27 (siège), 317 à 320 (cession), 323 à 328 (gérance), 357 à 364
// (décisions extraordinaires, capital), 366 à 370 (réduction du capital), 67, 311 et 311-1, 200 à 241, 266 et 384 (dissolution, liquidation).
// Le pays n'apparaît que par son nom et la nationalité de son droit (nationalLaw.ts) : aucune règle nationale n'est inventée.
// Les actes restent des projets à compléter (parts présentes, date, lieu), relire et signer ; ils ne valent ni dépôt ni preuve.
import { NATIONAL_LAW, autoActsCountry } from './nationalLaw';
import { countryLabel, findCountry } from './countrySearch';
import { globalDirectorActs, globalNameActs, globalSeatActs } from './corporateGlobal';
import {
  BUYER_KIND, ID_TYPES, IN_KIND_AUDITOR_THRESHOLD, cessionNeedsApproval, RESERVE_SOURCES, capitalFigures, fcfa, managerName, partRanges,
  activityAfter, fullName, reductionFigures, isTransfer, DISSOLUTION_REASONS, type ClosingAnswers, type DissolutionAnswers, type ReductionAnswers, type ActivityAnswers, type CapitalAnswers, type CessionAnswers, type ChangeAnswers, type ChangeType, type ManagerAnswers, type NameAnswers, type SeatAnswers,
} from './corporateChange';

export const ACTS_BASIS = 'SANKOFA-ACTES-MODIF-OHADA-2026-11 v3';
const AU = 'AUSCGIE';

export type ActDoc = { key: string; heading: string; title: string; refs: string; sections: [string, string][]; signers: string[] };
export type ActCompany = { name: string; legalForm: string; country: string; city: string };

/** Majorités légales des SARL (AUSCGIE révisé). Une clause des statuts peut exiger plus pour la nomination du gérant (art. 323). */
export const MAJORITY = {
  statutes: { text: 'au moins les trois quarts du capital social', ref: 'art. 358' },
  manager: { text: 'plus de la moitié du capital, sauf majorité plus forte prévue par les statuts', ref: 'art. 323' },
  revocation: { text: 'plus de la moitié des parts sociales', ref: 'art. 326' },
  reserves: { text: 'au moins la moitié des parts sociales', ref: 'art. 360' },
  approval: { text: 'la majorité des associés non cédants représentant au moins les trois quarts des parts sociales, déduction faite des parts du cédant', ref: 'art. 319' },
  liquidator: { text: 'la majorité en capital des associés', ref: 'art. 206' },
  // Avis Legalis Africa du 28 nov. 2026 (SANKOFA-CONTROLE-ACTES-2026-11) : seuil rigide de 51 % supprimé ; majorité absolue en
  // capital (plus de 50 %), régime exact de la clôture à confirmer (Q21) : le modèle reste non validable tant que Q21 est ouverte.
  closing: { text: 'plus de la moitié du capital social, sauf majorité plus forte prévue par les statuts', ref: 'art. 217' },
} as const;
export type MajorityKey = keyof typeof MAJORITY;

const date = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/^1 /, '1er ');
const sameCity = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** « de nationalité ivoirienne » quand l'adjectif est connu, sinon « ressortissant(e) de : <pays> ». */
const nationality = (code: string) => { const law = NATIONAL_LAW[code]; if (law) return `de nationalité ${law.adj[1]}`; const c = findCountry(code); return `ressortissant(e) de : ${c ? countryLabel(c, 'fr') : code}`; };

/** Organe qui décide et règle de vote, pour chaque modification (diagnostic et en-tête des actes). */
export function decisionRule(type: ChangeType, a: ChangeAnswers, company: ActCompany): { organ: 'GERANT' | 'ASSOCIES' | 'ASSOCIE_UNIQUE'; majorities: MajorityKey[]; refs: string[] } {
  const single = company.legalForm === 'SARLU';
  if (type === 'SIEGE') {
    if (sameCity((a as SeatAnswers).newCity, company.city)) return { organ: 'GERANT', majorities: [], refs: ['art. 27 al. 2'] };
    return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : ['statutes'], refs: ['art. 27 al. 1', single ? 'art. 357 (renvoi aux art. 558 à 561)' : 'art. 358'] };
  }
  if (type === 'GERANT') {
    const m = a as ManagerAnswers;
    const keys: MajorityKey[] = ['manager', ...(m.departure === 'REVOCATION' ? ['revocation' as const] : []), ...(m.inStatutes === 'NO' ? [] : ['statutes' as const])];
    return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : keys, refs: [...keys.map(k => MAJORITY[k].ref), 'art. 324', ...(single ? ['art. 357 (renvoi aux art. 558 à 561)'] : [])] };
  }
  if (type === 'CESSION') {
    const c = a as CessionAnswers;
    // SARLU dont l'associé unique ne vend qu'une partie : la société a ensuite deux associés, qui décident ensemble.
    const single = company.legalForm === 'SARLU' && c.partsSold === c.sellerParts;
    const keys: MajorityKey[] = [...(cessionNeedsApproval(c, company.legalForm) ? ['approval' as const] : []), 'statutes'];
    return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : keys, refs: ['art. 317', c.buyerKind === 'THIRD' ? 'art. 319' : 'art. 318', ...(single ? ['art. 357 (renvoi aux art. 558 à 561)'] : ['art. 358'])] };
  }
  if (type === 'REDUCTION') {
    const r = a as ReductionAnswers;
    return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : ['statutes'], refs: ['art. 67', 'art. 366', 'art. 367', 'art. 368', ...(r.cause === 'REFUND' ? ['art. 370'] : []), 'art. 311', single ? 'art. 357 (renvoi aux art. 558 à 561)' : 'art. 358'] };
  }
  if (type === 'CLOTURE') {
    const c = a as ClosingAnswers;
    if (c.dissolution.transfer) return { organ: 'ASSOCIE_UNIQUE', majorities: [], refs: ['art. 201'] };
    return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : ['closing'], refs: ['art. 205', 'art. 216', 'art. 217', 'art. 218', 'art. 219', 'art. 220', ...(c.outcome === 'BALANCE' ? ['art. 237', 'art. 238', 'art. 239', 'art. 240'] : []), 'art. 268', single ? 'art. 357 (renvoi aux art. 558 à 561)' : 'art. 235'] };
  }
  if (type === 'DISSOLUTION') {
    const d = a as DissolutionAnswers;
    const liq = isTransfer(d) ? [] : ['art. 204', 'art. 205', 'art. 206', 'art. 207', 'art. 210', 'art. 213', 'art. 214', 'art. 216', 'art. 217', 'art. 220', 'art. 228', 'art. 230', 'art. 231', 'art. 232', 'art. 266'];
    const extra = [...(d.reason === 'LOSSES' ? ['art. 371'] : []), ...(d.hasAuditor ? ['art. 225'] : [])];
    return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : ['statutes', 'liquidator'], refs: ['art. 200', 'art. 201', 'art. 202', ...liq, ...extra, 'art. 384', single ? 'art. 357 (renvoi aux art. 558 à 561)' : 'art. 358'] };
  }
  if (type === 'ACTIVITE') return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : ['statutes'], refs: ['art. 19', 'art. 20', 'art. 21', 'art. 22', single ? 'art. 357 (renvoi aux art. 558 à 561)' : 'art. 358'] };
  if (type === 'NOM') return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : ['statutes'], refs: ['art. 14', 'art. 16', 'art. 17', 'art. 18', single ? 'art. 357 (renvoi aux art. 558 à 561)' : 'art. 358'] };
  const c = a as CapitalAnswers;
  const key: MajorityKey = c.mode === 'RESERVES' ? 'reserves' : 'statutes';
  const refs = [MAJORITY[key].ref, ...(c.mode === 'CASH' ? ['art. 361', 'art. 361-1', 'art. 361-2'] : []), ...(c.mode === 'IN_KIND' ? ['art. 311-1', 'art. 363', ...(single ? [] : ['art. 364'])] : []), 'art. 311'];
  return { organ: single ? 'ASSOCIE_UNIQUE' : 'ASSOCIES', majorities: single ? [] : [key], refs: [...refs, ...(single ? ['art. 357 (renvoi aux art. 558 à 561)'] : [])] };
}

function header(company: ActCompany, rccm: string, seat?: string, capital?: number) {
  const law = NATIONAL_LAW[company.country]!;
  const form = company.legalForm === 'SARLU' ? 'Société à responsabilité limitée unipersonnelle' : 'Société à responsabilité limitée';
  return `${company.name}, ${form} de droit ${law.adj[0]}, au capital de ${capital ? fcfa(capital) : '______ FCFA'}, régie par l’${AU} et les lois non contraires applicables ${law.inCountry} (${AU} art. 1), siège : ${seat ?? company.city}, RCCM ${rccm}.`;
}
const vote = (single: boolean, key: MajorityKey) => single ? 'Décision prise par l’associé unique.'
  : key === 'approval' ? `Cette résolution est adoptée par les associés non cédants représentant ______ parts sociales sur ______ (parts du cédant déduites), soit ${MAJORITY.approval.text} (${AU} ${MAJORITY.approval.ref}), sauf règles différentes prévues par les statuts.`
  : `Cette résolution est adoptée par les associés représentant ______ parts sociales sur ______, soit ${MAJORITY[key].text} (${AU} ${MAJORITY[key].ref}).${key === 'manager' || key === 'revocation' ? ' Toute délibération prise sans cette majorité est nulle.' : ''}`;
const presence = (single: boolean, parts?: number) => single
  ? ['Associé unique', `L’associé unique, seul titulaire de toutes les parts sociales, exerce les pouvoirs de la collectivité des associés (${AU} art. 357, qui renvoie aux art. 558 à 561, à l’exception des deuxièmes alinéas des art. 558 et 559). Ses décisions sont consignées dans le présent procès-verbal, versé aux archives de la société (art. 560) ; celles qui donnent lieu à publicité légale sont publiées dans les mêmes formes qu’une décision d’assemblée (art. 561).`] as [string, string]
  : ['Présence', `[Assemblée] Les associés se sont réunis le ____________ à ____________. Associés présents : ______________________ ; associés représentés et leurs mandataires : ______________________ ; ils détiennent ______ parts sociales sur ${parts ? `les ${parts}` : 'les ______'} parts composant le capital. Documents et rapports soumis : ______________________. Résumé des débats : ______________________. Le résultat des votes figure sous chaque résolution ; le procès-verbal est signé par chacun des associés présents (${AU} art. 342).\n[Ou consultation écrite, si les statuts la prévoient — article ______ des statuts] Le texte des résolutions et les documents ont été adressés à chaque associé le ____________ ; chacun a disposé d’au moins quinze (15) jours à compter de leur réception pour voter (${AU} art. 340). Les réponses de chaque associé sont annexées et le procès-verbal est signé par le ou les gérants (${AU} art. 342). Rayer la mention inutile.`] as [string, string];
const powers: [string, string] = ['Pouvoirs', 'Tous pouvoirs sont donnés au gérant, ou au porteur d’une copie du présent procès-verbal, pour accomplir les formalités de dépôt et de publicité, et demander l’inscription modificative au Registre du commerce et du crédit mobilier dans les trente (30) jours de la modification (AUDCG art. 52).'];
const restOfStatutes: [string, string] = ['Reste des statuts', `Les autres articles des statuts sont inchangés. La modification des statuts est établie dans la même forme que les statuts : acte notarié ou acte offrant des garanties d’authenticité, sauf dispositions nationales contraires (${AU} art. 10). Le gérant certifie conforme la version mise à jour (${AU} art. 343).`];
/** Augmentation ou réduction du capital : dépôt de la décision au greffe dans le mois, en plus de l'inscription modificative. */
const capitalPowers = `${powers[1]} Une copie certifiée conforme de la présente décision est déposée au greffe de la juridiction compétente dans le délai d’un (1) mois à compter de son adoption, et un avis est inséré dans un journal habilité à recevoir les annonces légales (${AU} art. 263 et 264).`;
const pvHeading = (single: boolean, what: string) => `${single ? 'Procès-verbal des décisions de l’associé unique' : 'Procès-verbal des décisions des associés'} — ${what}`;
const pvSigners = (single: boolean) => single ? ['L’associé unique'] : ['Chacun des associés présents (assemblée)', 'Le ou les gérants (consultation écrite)'];
const refsOf = (r: string[]) => `${AU} (OHADA, révisé le 30 janvier 2014) ${[...new Set(r)].join(', ')} ; lois non contraires de l’État du siège (art. 1). Projet à compléter et relire avant signature.`;

function seatActs(a: SeatAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('SIEGE', a, company);
  const single = company.legalForm === 'SARLU';
  const country = NATIONAL_LAW[company.country]!.name;
  const newSeat = `${a.newAddress}, ${a.newCity} (${country})`;
  const decision: ActDoc = rule.organ === 'GERANT'
    ? { key: 'decision', heading: 'Décision du gérant — transfert du siège social', title: header(company, a.rccm, a.currentAddress), refs: refsOf(rule.refs), signers: ['Le gérant'],
        sections: [
          ['Pouvoir du gérant', `Le nouveau siège reste dans la même ville : le gérant peut décider seul le transfert (${AU} art. 27 al. 2).`],
          ['Transfert du siège', `Le gérant transfère le siège social de ${a.currentAddress} à ${newSeat}, à compter du ${date(a.effectiveDate)}.`],
          ['Statuts', 'L’article des statuts relatif au siège social est modifié en conséquence ; les associés en sont informés.'],
          powers,
        ] }
    : { key: 'decision', heading: pvHeading(single, 'transfert du siège social'), title: header(company, a.rccm, a.currentAddress), refs: refsOf(rule.refs), signers: pvSigners(single),
        sections: [
          presence(single),
          ['Première résolution — transfert du siège', `Le siège social est transféré de ${a.currentAddress} à ${newSeat}, à compter du ${date(a.effectiveDate)}. Le transfert dans une autre ville suit les règles de modification des statuts (${AU} art. 27 al. 1).\n${vote(single, 'statutes')}`],
          ['Deuxième résolution — modification des statuts', `En conséquence, l’article des statuts relatif au siège social est rédigé comme indiqué dans le document « Statuts — article Siège social » joint.\n${vote(single, 'statutes')}`],
          ['Troisième résolution — pouvoirs', powers[1]],
        ] };
  return [decision, {
    key: 'statutes', heading: 'Statuts — nouvelle rédaction de l’article « Siège social »', title: header(company, a.rccm, newSeat), refs: refsOf(['art. 27', 'art. 359']), signers: ['Le gérant (certifié conforme)'],
    sections: [
      ['Article « Siège social » (nouvelle rédaction)', `Le siège social est fixé à ${newSeat}. Il peut être transféré dans la même ville par simple décision du gérant (${AU} art. 27 al. 2) ; dans une autre ville du pays, par décision des associés prise dans les conditions prévues pour la modification des statuts, ou de l’associé unique (${AU} art. 27 al. 1 et 358) ; un transfert dans un État qui n’est pas partie à l’OHADA exige l’unanimité des associés (${AU} art. 359).`],
      restOfStatutes,
    ],
  }];
}

function managerActs(m: ManagerAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('GERANT', m, company);
  const single = company.legalForm === 'SARLU';
  const p = m.manager, name = managerName(p), role = m.mode === 'ADD' ? 'co-gérant' : 'gérant';
  const identity = `${name}, né(e) le ${date(p.birthDate)} à ${p.birthPlace}, ${nationality(p.nationality)}, demeurant ${p.address}, titulaire ${p.idType === 'PASSPORT' ? 'du passeport' : `de la ${ID_TYPES[p.idType].toLowerCase()}`} n° ${p.idNumber}${p.isAssociate ? ', associé(e)' : ', non associé(e)'}`;
  const sections: [string, string][] = [presence(single)];
  let n = 0;
  const ord = () => ['Première', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième'][n++] ?? `${n}e`;
  if (m.mode === 'REPLACE' && m.outgoingName) {
    if (m.departure === 'RESIGNATION') sections.push([`${ord()} résolution — démission`, `${single ? 'L’associé unique prend' : 'Les associés prennent'} acte de la démission de ${m.outgoingName} de ses fonctions de gérant, à compter du ${date(m.effectiveDate)}. Le gérant peut librement démissionner ; si la démission est faite sans juste motif, la société peut demander en justice réparation du préjudice qu’elle subit (${AU} art. 327). La lettre de démission est jointe.`]);
    if (m.departure === 'REVOCATION') sections.push([`${ord()} résolution — révocation`, `${m.outgoingName} est révoqué(e) de ses fonctions de gérant, à compter du ${date(m.effectiveDate)}. Une révocation sans juste motif peut donner lieu à dommages et intérêts (${AU} art. 326).\n${vote(single, 'revocation')}`]);
    if (m.departure === 'END_OF_TERM') sections.push([`${ord()} résolution — fin du mandat`, `${single ? 'L’associé unique constate' : 'Les associés constatent'} que le mandat de gérant de ${m.outgoingName} prend fin le ${date(m.effectiveDate)} et ${single ? 'décide' : 'décident'} de ne pas le renouveler.`]);
  }
  sections.push([`${ord()} résolution — nomination`, `${identity}, est nommé(e) ${role} de la société à compter du ${date(m.effectiveDate)}, pour la durée prévue par les statuts ou, à défaut, pour quatre (4) ans, rééligible (${AU} art. 323 et 324).${m.mode === 'ADD' ? ` Les gérants détiennent séparément les pouvoirs de gestion, sauf le droit pour chacun de s’opposer à toute opération avant qu’elle ne soit conclue (${AU} art. 328).` : ''} Sa rémunération éventuelle est fixée par les statuts ou par une décision distincte (${AU} art. 325)${single ? '' : ' ; s’il est associé, il ne prend pas part au vote sur sa rémunération et ses voix ne comptent pas dans la majorité, à peine de nullité'}.\n${vote(single, 'manager')}`]);
  if (m.inStatutes !== 'NO') sections.push([`${ord()} résolution — statuts`, `${m.mode === 'ADD' ? `${m.inStatutes === 'UNKNOWN' ? 'Si les statuts désignent nominativement les gérants, l’' : 'L’'}article qui les désigne est complété par la nomination de ${name}, sans retirer le ou les gérants qui restent en fonctions.` : `${m.inStatutes === 'UNKNOWN' ? 'Si le gérant est désigné dans les statuts, l’' : 'L’'}article des statuts qui le désigne est mis à jour au nom de ${name}.`} C’est une modification des statuts.\n${vote(single, 'statutes')}`]);
  sections.push([`${ord()} résolution — pouvoirs`, powers[1]]);
  const acts: ActDoc[] = [
    { key: 'decision', heading: pvHeading(single, m.mode === 'ADD' ? 'nomination d’un co-gérant' : 'changement de gérant'), title: header(company, m.rccm), refs: refsOf(rule.refs), signers: pvSigners(single), sections },
    { key: 'acceptance', heading: 'Acceptation des fonctions de gérant et déclaration sur l’honneur', title: header(company, m.rccm), refs: `${AU} art. 323 ; AUDCG (OHADA) art. 10, 47 et 52. Projet à compléter et signer.`, signers: [name],
      sections: [
        ['Acceptation', `Je soussigné(e) ${identity}, déclare accepter les fonctions de ${role} de la société ${company.name}, à compter du ${date(m.effectiveDate)}.`],
        ['Déclaration sur l’honneur', 'Je déclare sur l’honneur n’être frappé(e) d’aucune des interdictions prévues par l’article 10 de l’AUDCG, ni d’aucune déchéance ou incompatibilité m’empêchant de gérer une société commerciale, et je m’engage à produire mon extrait de casier judiciaire, ou le document qui en tient lieu, dans le délai prévu par l’AUDCG (art. 47).'],
        ['Sincérité', 'Je certifie l’exactitude de ces informations et sais qu’une fausse déclaration m’expose aux sanctions prévues par la loi.'],
      ] },
  ];
  if (m.departure === 'RESIGNATION' && m.outgoingName) acts.push({ key: 'resignation', heading: 'Lettre de démission du gérant', title: header(company, m.rccm), refs: `${AU} art. 327. Projet à compléter et signer.`, signers: [m.outgoingName],
    sections: [['Démission', `Je soussigné(e) ${m.outgoingName}, gérant de la société ${company.name}, déclare démissionner de mes fonctions de gérant à compter du ${date(m.effectiveDate)}. Je remets aux associés les documents de la société en ma possession.`]] });
  return acts;
}

function capitalActs(c: CapitalAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('CAPITAL', c, company);
  const single = company.legalForm === 'SARLU';
  const f = capitalFigures(c);
  const ranges = partRanges(c);
  const key: MajorityKey = c.mode === 'RESERVES' ? 'reserves' : 'statutes';
  const newcomers = c.subscribers.filter(s => !s.isAssociate).map(s => s.name);
  // Après l'entrée d'un nouvel associé, la SARLU devient une SARL : les statuts mis à jour portent la nouvelle forme.
  const after: ActCompany = single && newcomers.length ? { ...company, legalForm: 'SARL' } : company;
  const inKindVote = single ? vote(true, key) : `L’apporteur ne prend pas part au vote ; ses parts sont exclues du calcul de la majorité. Cette résolution est adoptée par les associés représentant ______ parts sociales sur les ______ parts prises en compte, soit au moins les trois quarts de cette base (${AU} art. 358 et 364). Toute délibération prise en violation de cette règle est nulle (${AU} art. 364).`;
  const sections: [string, string][] = [presence(single, c.currentParts)];
  const list = ranges.map((r, i) => { const s = c.subscribers[i]!; return `${s.name} : ${s.parts} parts (n° ${r.from} à ${r.to}), soit ${fcfa(s.parts * f.nominal)}${s.contribution ? `, en échange de : ${s.contribution}` : ''}`; }).join(' ; ');
  if (c.mode === 'RESERVES') {
    sections.push(['Première résolution — augmentation du capital', `Au vu des derniers comptes approuvés, le capital social est augmenté de ${fcfa(c.amount)} par incorporation de ${RESERVE_SOURCES[c.reserveSource!].toLowerCase()}, pour être porté de ${fcfa(c.currentCapital)} à ${fcfa(f.newCapital)}. La valeur de chacune des ${c.currentParts} parts sociales passe de ${fcfa(f.nominal)} à ${fcfa(f.newNominal)} ; chaque associé garde le même nombre de parts (${AU} art. 360).\n${vote(single, 'reserves')}`]);
  } else {
    sections.push(['Première résolution — augmentation du capital', `Le capital social est augmenté de ${fcfa(c.amount)}, pour être porté de ${fcfa(c.currentCapital)} à ${fcfa(f.newCapital)}, par la création de ${f.newParts} parts sociales nouvelles de ${fcfa(f.nominal)} chacune, ${c.mode === 'CASH' ? 'à souscrire en numéraire' : 'attribuées en rémunération d’apports en nature'}. Aucun avantage particulier n’est accordé.\n${vote(single, key)}`]);
    if (c.mode === 'CASH') {
      sections.push(['Deuxième résolution — souscription et versement', `Les parts nouvelles sont souscrites ainsi : ${list}. Elles sont libérées de ${c.paidPercent} % de leur valeur à la souscription${c.paidPercent! < 100 ? ` ; le reste est versé en une ou plusieurs fois dans les deux (2) ans à compter du jour où l’augmentation est devenue définitive` : ''} (${AU} art. 361-1). Les fonds sont déposés auprès de ${c.depositary} (${AU} art. 361) ; le gérant en dispose en remettant au dépositaire un certificat du RCCM attestant du dépôt d’une inscription modificative consécutive à l’augmentation (${AU} art. 361). La déclaration notariée de souscription et de versement est déposée en annexe au RCCM (${AU} art. 264, 3°). Si l’augmentation n’est pas réalisée dans les six (6) mois du premier dépôt des fonds, tout souscripteur peut demander leur retrait en justice (${AU} art. 362).\n${vote(single, key)}`]);
    } else {
      sections.push(['Deuxième résolution — apports en nature', `Les apports suivants sont acceptés et rémunérés par des parts intégralement libérées (${AU} art. 311-1) : ${list}. ${c.commissaire ? `${c.commissaire}, commissaire aux apports choisi sur la liste des commissaires aux comptes, a été désigné(e) à l’unanimité des associés le ____________ / par la juridiction compétente le ____________ (rayer la mention inutile), selon les modalités prévues lors de la constitution (${AU} art. 363 et 312). Son rapport, soumis à la présente décision, décrit chaque apport, indique le mode d’évaluation et atteste que la valeur des apports correspond au moins à la valeur du nominal des parts à émettre ; les délibérations prises en l’absence du commissaire aux apports obligatoire sont nulles (${AU} art. 363).` : `La valeur totale des apports ne dépasse pas ${fcfa(IN_KIND_AUDITOR_THRESHOLD)} : la désignation d’un commissaire aux apports n’est pas obligatoire (${AU} art. 363). Le gérant et les associés sont responsables de la valeur attribuée aux apports en nature, solidairement, pendant cinq (5) ans, à l’égard des tiers (${AU} art. 365 et 312).`} La valeur proposée ne peut être réduite qu’à l’unanimité des souscripteurs et avec le consentement exprès de l’apporteur, mentionné au procès-verbal ; à défaut, l’augmentation est nulle (${AU} art. 365).\n${inKindVote}`]);
    }
    if (newcomers.length) sections.push(['Résolution — nouveaux associés', `${newcomers.join(', ')} ${newcomers.length > 1 ? 'deviennent associés' : 'devient associé(e)'} par la souscription de parts nouvelles.${single ? ' La société compte désormais plusieurs associés : elle devient une société à responsabilité limitée pluripersonnelle et les statuts sont adaptés en conséquence.' : ''}\n${vote(single, 'statutes')}`]);
  }
  sections.push(['Résolution — modification des statuts', `Les articles des statuts relatifs aux apports et au capital social sont rédigés comme indiqué dans le document « Statuts — articles Apports et Capital social » joint. ${c.mode === 'CASH' ? 'Au vu des souscriptions et des justificatifs de versement annexés, l’' : 'L’'}augmentation est constatée dans le présent procès-verbal et réputée réalisée (${AU} art. 361-2).\n${vote(single, key)}`]);
  sections.push(['Résolution — pouvoirs', capitalPowers]);
  const acts: ActDoc[] = [
    { key: 'decision', heading: pvHeading(single, 'augmentation du capital social'), title: header(company, c.rccm, undefined, c.currentCapital), refs: refsOf(rule.refs), signers: pvSigners(single), sections },
    { key: 'statutes', heading: 'Statuts — nouvelle rédaction des articles « Apports » et « Capital social »', title: header(after, c.rccm, undefined, f.newCapital), refs: refsOf(['art. 311', c.mode === 'CASH' ? 'art. 361-1' : 'art. 311-1']), signers: ['Le gérant (certifié conforme)'],
      sections: [
        ['Article « Apports » (ajout)', c.mode === 'RESERVES'
          ? `Par décision du ${date(c.effectiveDate)}, le capital a été augmenté de ${fcfa(c.amount)} par incorporation de ${RESERVE_SOURCES[c.reserveSource!].toLowerCase()}.`
          : `Par décision du ${date(c.effectiveDate)}, il a été fait des apports ${c.mode === 'CASH' ? 'en numéraire' : 'en nature'} d’un montant total de ${fcfa(c.amount)} : ${list}.`],
        ['Article « Capital social » (nouvelle rédaction)', `Le capital social est fixé à ${fcfa(f.newCapital)}. Il est divisé en ${f.totalParts} parts sociales de ${fcfa(f.newNominal)} chacune${c.mode === 'RESERVES' ? ', réparties entre les associés comme avant l’augmentation' : `. Les parts n° 1 à ${c.currentParts} restent réparties entre les associés comme avant l’augmentation ; les parts n° ${c.currentParts + 1} à ${f.totalParts} sont attribuées comme indiqué à l’article « Apports »`}.`],
        restOfStatutes,
      ] },
  ];
  if (c.mode === 'CASH') {
    acts.push({ key: 'subscriptions', heading: 'Bulletins de souscription de parts sociales nouvelles', title: header(company, c.rccm, undefined, c.currentCapital), refs: refsOf(['art. 361', 'art. 361-1']), signers: c.subscribers.map(s => s.name),
      sections: c.subscribers.map((s, i) => [`Bulletin n° ${i + 1} — ${s.name}`, `Je soussigné(e) ${s.name} déclare souscrire ${s.parts} parts sociales nouvelles de ${fcfa(f.nominal)} chacune (n° ${ranges[i]!.from} à ${ranges[i]!.to}), soit ${fcfa(s.parts * f.nominal)}, et verser ce jour ${fcfa(Math.ceil(s.parts * f.nominal * c.paidPercent! / 100))} (${c.paidPercent} %) auprès de ${c.depositary}${c.paidPercent! < 100 ? ', le reste dans les deux (2) ans à compter du jour où l’augmentation sera devenue définitive (AUSCGIE art. 361-1)' : ''}.`] as [string, string]) });
    acts.push({ key: 'payments', heading: 'Liste des souscripteurs et état des versements', title: header(company, c.rccm, undefined, c.currentCapital), refs: refsOf(['art. 361']), signers: ['Le gérant (certifiée exacte)'],
      sections: [
        ...c.subscribers.map((s, i) => [s.name, `${s.parts} parts (n° ${ranges[i]!.from} à ${ranges[i]!.to}) · souscrit ${fcfa(s.parts * f.nominal)} · versé ${fcfa(Math.ceil(s.parts * f.nominal * c.paidPercent! / 100))}${s.isAssociate ? '' : ' · nouvel associé'}`] as [string, string]),
        ['Total', `${f.newParts} parts · souscrit ${fcfa(c.amount)} · versé ${fcfa(c.subscribers.reduce((t, s) => t + Math.ceil(s.parts * f.nominal * c.paidPercent! / 100), 0))} · fonds déposés auprès de ${c.depositary}.`],
      ] });
  }
  if (c.mode === 'IN_KIND') acts.push({ key: 'contributions', heading: 'Description et évaluation des apports en nature', title: header(company, c.rccm, undefined, c.currentCapital), refs: refsOf(['art. 311-1', 'art. 312', 'art. 363', 'art. 365']), signers: c.subscribers.map(s => s.name),
    sections: [
      ...c.subscribers.map((s, i) => [`Apport n° ${i + 1} — ${s.name}`, `Bien apporté : ${s.contribution}. Valeur retenue : ${fcfa(s.parts * f.nominal)}, rémunérée par ${s.parts} parts intégralement libérées (n° ${ranges[i]!.from} à ${ranges[i]!.to}). L’apporteur garantit qu’il est propriétaire du bien et qu’il est libre de l’apporter.`] as [string, string]),
      ['Évaluation', c.commissaire ? `Évaluation contrôlée par ${c.commissaire}, commissaire aux apports, dont le rapport est joint (${AU} art. 363).` : `Valeur totale ${fcfa(c.amount)}, sans commissaire aux apports (non obligatoire jusqu’à ${fcfa(IN_KIND_AUDITOR_THRESHOLD)}, ${AU} art. 363) ; le gérant et les associés en sont responsables, solidairement, pendant cinq (5) ans, à l’égard des tiers (${AU} art. 365 et 312).`],
    ] });
  return acts;
}


function cessionActs(c: CessionAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('CESSION', c, company);
  const single = company.legalForm === 'SARLU';
  const approval = cessionNeedsApproval(c, company.legalForm);
  const law = c.buyerKind === 'THIRD' ? 'art. 319' : 'art. 318';
  const clause = c.statutesClause === 'NONE' ? '' : ` Si les statuts prévoient leurs propres règles de vente (accord, priorité d’achat…), elles s’appliquent à la place des règles ci-dessus (${AU} art. 318 et 319) : à vérifier avant signature.`;
  const sold = `${c.partsSold} parts sociales de ${fcfa(c.nominal)} chacune, numérotées ______ à ______`;
  const allSold = c.partsSold === c.sellerParts;
  const after = allSold ? `${c.buyerName} : ${c.buyerParts + c.partsSold} parts (${c.sellerName} n’est plus associé(e))` : `${c.sellerName} : ${c.sellerParts - c.partsSold} parts ; ${c.buyerName} : ${c.buyerParts + c.partsSold} parts`;
  const others = single ? '' : ' ; les autres associés gardent leurs parts';
  // Vente partielle par l'associé unique : la société compte ensuite deux associés, c'est une SARL.
  const afterForm: ActCompany = single && !allSold ? { ...company, legalForm: 'SARL' } : company;
  const capital = c.totalParts * c.nominal;
  const acts: ActDoc[] = [{
    key: 'deed', heading: 'Acte de cession de parts sociales', title: header(company, c.rccm, undefined, capital), refs: refsOf(['art. 317', law, ...(approval ? ['art. 320'] : [])]), signers: [`${c.sellerName} (le cédant)`, `${c.buyerName} (le cessionnaire)`],
    sections: [
      ['Les parties', `${c.sellerName}, associé(e) titulaire de ${c.sellerParts} parts sociales, ci-après « le cédant », et ${c.buyerName} (${BUYER_KIND[c.buyerKind].toLowerCase()}${c.buyerKind === 'ASSOCIATE' ? `, titulaire de ${c.buyerParts} parts` : ''}), ci-après « le cessionnaire ».`],
      ['Objet', `Le cédant cède au cessionnaire, qui accepte, ${sold}, sur les ${c.totalParts} parts composant le capital de la société.`],
      ['Prix', `La cession est consentie pour ${fcfa(c.price)}. ${c.paymentTerms === 'PAID' ? 'Ce prix est payé ce jour ; la signature du présent acte vaut quittance.' : 'Ce prix est payé au plus tard le ____________, selon les modalités suivantes : ______________________.'}`],
      ['Propriété', `Le cessionnaire devient propriétaire des parts cédées à compter du ${date(c.effectiveDate)}${approval ? ', sous réserve de l’accord des associés' : ''}, avec les droits attachés à ces parts.`],
      ['Garantie', 'Le cédant garantit qu’il est seul propriétaire des parts cédées, qu’elles sont entièrement libérées et libres de tout nantissement ou autre droit au profit d’un tiers.'],
      ['Accord des associés', approval
        ? `Le cessionnaire est étranger à la société : sauf règles différentes des statuts, la cession n’est possible qu’avec l’accord de la majorité des associés non cédants représentant les trois quarts des parts, déduction faite des parts du cédant. Le projet est notifié à la société et à chaque associé ; sans réponse de la société dans les trois (3) mois de la dernière notification, l’accord est réputé acquis. En cas de refus, les associés sont indéfiniment et solidairement tenus, dans les trois (3) mois de la notification du refus au cédant, d’acquérir les parts à un prix fixé d’un commun accord ou, à défaut, par un expert nommé par la juridiction compétente à la demande de la partie la plus diligente ; ce délai peut être prorogé une seule fois par la juridiction, de cent vingt (120) jours au plus, les sommes dues portant alors intérêt au taux légal. Avec le consentement du cédant, la société peut aussi décider, dans les mêmes délais, de réduire son capital du montant nominal de ces parts et de les racheter au prix convenu ou fixé de la même façon. Toute cession faite en violation de ces règles ou des clauses des statuts est nulle (${AU} art. 319). À l’expiration de ces délais, si aucune de ces solutions n’est intervenue, le cédant peut librement réaliser la cession prévue ou y renoncer et conserver ses parts (${AU} art. 320).${clause}`
        : `${single ? 'La société ne compte qu’un associé, le cédant : aucun accord d’autres associés n’est requis.' : `La cession ${c.buyerKind === 'ASSOCIATE' ? 'entre associés' : 'entre conjoints, ascendants et descendants'} est libre, à défaut de modalités prévues par les statuts ; toute cession faite en violation des clauses des statuts prises sur ce point est nulle (${AU} art. 318).`}${clause}`],
      ['Opposabilité', `La cession sera rendue opposable à la société par signification par exploit d’huissier ou notification par tout moyen permettant d’établir sa réception effective, par acceptation de la société dans un acte authentique, ou par dépôt d’un original du présent acte au siège contre remise d’une attestation du gérant ; elle ne sera opposable aux tiers qu’après l’une de ces formalités, la modification des statuts et sa publicité au RCCM (${AU} art. 317).`],
      ['Frais', 'Les frais, droits et formalités de la cession sont à la charge du cessionnaire, sauf accord contraire des parties.'],
    ],
  }];
  if (approval) {
    acts.push({ key: 'notice', heading: 'Notification du projet de cession à la société et aux associés', title: header(company, c.rccm, undefined, capital), refs: refsOf(['art. 319']), signers: [`${c.sellerName} (le cédant)`],
      sections: [
        ['Projet', `Je soussigné(e) ${c.sellerName} vous notifie mon projet de céder ${c.partsSold} parts sociales à ${c.buyerName}, personne extérieure à la société, pour ${fcfa(c.price)}.`],
        ['Délai', `La société dispose de trois (3) mois à compter de la dernière notification pour faire connaître sa décision ; à défaut, l’accord est réputé acquis (${AU} art. 319).`],
        ['Destinataires', 'La société (au siège, à l’attention du gérant) et chacun des associés : ______________________. Notification par exploit d’huissier ou tout moyen prouvant sa réception.'],
      ] });
    acts.push({ key: 'approval', heading: pvHeading(false, 'accord sur la cession de parts à un tiers'), title: header(company, c.rccm, undefined, capital), refs: refsOf(['art. 319']), signers: pvSigners(false),
      sections: [presence(false, c.totalParts), ['Résolution — accord', `Les associés non cédants agréent ${c.buyerName} comme cessionnaire des ${c.partsSold} parts sociales de ${c.sellerName} visées au projet notifié. Cet agrément ne réalise pas à lui seul la cession : elle prend effet par l’acte de cession et devient opposable selon l’article 317. Le cédant ne prend pas part à ce vote ; ses parts sont déduites.\n${vote(false, 'approval')}`]] });
  }
  const pvSingle = single && allSold;
  acts.push({ key: 'decision', heading: pvHeading(pvSingle, 'mise à jour des statuts après cession de parts'), title: header(afterForm, c.rccm, undefined, capital), refs: refsOf(rule.refs), signers: pvSingle ? [`${c.buyerName} (nouvel associé unique)`] : pvSigners(false),
    sections: [
      presence(pvSingle, c.totalParts),
      ['Première résolution — constat de la cession', `Il est pris acte de la cession par ${c.sellerName} de ${c.partsSold} parts sociales à ${c.buyerName}, par acte du ${date(c.effectiveDate)}. Nouvelle répartition des parts concernées : ${after}${others}.${single ? (allSold ? ` ${c.buyerName} devient l’associé unique et prend les décisions suivantes.` : ' La société compte désormais deux associés : elle devient une société à responsabilité limitée pluripersonnelle et les statuts sont adaptés en conséquence.') : ''}`],
      ['Deuxième résolution — modification des statuts', `L’article des statuts relatif à la répartition des parts sociales est rédigé comme indiqué dans le document « Statuts — article Parts sociales » joint.\n${vote(pvSingle, 'statutes')}`],
      ['Troisième résolution — pouvoirs', powers[1]],
    ] });
  acts.push({ key: 'deposit', heading: 'Attestation de dépôt de l’acte de cession au siège', title: header(company, c.rccm, undefined, capital), refs: refsOf(['art. 317']), signers: ['Le gérant'],
    sections: [['Attestation', `Je soussigné(e), gérant de la société ${company.name}, atteste avoir reçu ce jour au siège un original de l’acte de cession du ${date(c.effectiveDate)} par lequel ${c.sellerName} cède ${c.partsSold} parts sociales à ${c.buyerName} (${AU} art. 317, 3°).`]] });
  acts.push({ key: 'statutes', heading: 'Statuts — nouvelle rédaction de l’article « Parts sociales »', title: header(afterForm, c.rccm, undefined, capital), refs: refsOf(['art. 317']), signers: ['Le gérant (certifié conforme)'],
    sections: [
      ['Article « Parts sociales » (nouvelle rédaction)', `Le capital est divisé en ${c.totalParts} parts sociales de ${fcfa(c.nominal)} chacune. À la suite de la cession du ${date(c.effectiveDate)}, ${after}${single ? '' : ' ; les autres parts restent attribuées comme avant la cession'}.`],
      restOfStatutes,
    ] });
  return acts;
}

function nameActs(n: NameAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('NOM', n, company);
  const single = company.legalForm === 'SARLU';
  const next = fullName(n);
  const form = company.legalForm === 'SARLU' ? 'société à responsabilité limitée unipersonnelle' : 'société à responsabilité limitée';
  return [
    { key: 'decision', heading: pvHeading(single, 'changement de dénomination sociale'), title: header(company, n.rccm), refs: refsOf(rule.refs), signers: pvSigners(single),
      sections: [
        presence(single),
        ['Première résolution — nouvelle dénomination', `À compter du ${date(n.effectiveDate)}, la société, actuellement dénommée « ${n.currentName} », prend la dénomination « ${n.newName} »${n.acronym ? `, avec pour sigle « ${n.acronym} »` : ''}. La dénomination se modifie dans les conditions prévues pour la modification des statuts (${AU} art. 18). ${n.nameChecked === 'YES' ? 'Il a été vérifié' : 'Il sera vérifié avant le dépôt'} que cette dénomination respecte les articles 14 à 18 et qu’aucune société déjà immatriculée au Registre du commerce et du crédit mobilier ne porte cette dénomination (${AU} art. 16).\n${vote(single, 'statutes')}`],
        ['Deuxième résolution — modification des statuts', `En conséquence, l’article des statuts relatif à la dénomination est rédigé comme indiqué dans le document « Statuts — article Dénomination » joint. Les autres articles sont inchangés ; la personne morale, son numéro RCCM, son capital et ses engagements restent les mêmes.\n${vote(single, 'statutes')}`],
        ['Troisième résolution — documents de la société', `À compter du ${date(n.effectiveDate)}, la nouvelle dénomination figure sur tous les actes et documents de la société destinés aux tiers (lettres, factures, annonces, publications), précédée ou suivie de la forme sociale, du montant du capital, de l’adresse du siège et du numéro RCCM (${AU} art. 17). Le gérant fait mettre à jour les comptes bancaires, les dossiers fiscaux et sociaux et les contrats en cours.`],
        ['Quatrième résolution — pouvoirs', powers[1]],
      ] },
    { key: 'statutes', heading: 'Statuts — nouvelle rédaction de l’article « Dénomination »', title: header({ ...company, name: n.newName }, n.rccm), refs: refsOf(['art. 14', 'art. 17', 'art. 18']), signers: ['Le gérant (certifié conforme)'],
      sections: [
        ['Article « Dénomination » (nouvelle rédaction)', `La société a pour dénomination « ${n.newName} »${n.acronym ? ` ; son sigle est « ${n.acronym} »` : ''}. Dans tous les actes et documents destinés aux tiers, la dénomination est précédée ou suivie immédiatement, en caractères lisibles, des mots « ${form} » ou des initiales « ${company.legalForm} », du montant du capital social, de l’adresse du siège et du numéro d’immatriculation au RCCM (${AU} art. 14 et 17).`],
        ['Historique', `Anciennement dénommée « ${n.currentName} », jusqu’au ${date(n.effectiveDate)}.`],
        restOfStatutes,
      ] },
    { key: 'notice', heading: `Lettre d’information — nouvelle dénomination de ${n.currentName}`, title: header({ ...company, name: n.newName }, n.rccm), refs: refsOf(['art. 17']), signers: ['Le gérant'],
      sections: [
        ['Objet', `Nous vous informons qu’à compter du ${date(n.effectiveDate)}, la société « ${n.currentName} » s’appelle « ${next} ». La société poursuit son activité sous sa nouvelle dénomination et son numéro RCCM ne change pas. Siège : ____________ ; capital : ____________ ; coordonnées bancaires : ____________. Merci de mettre à jour vos dossiers ; le justificatif de l’inscription modificative au RCCM est joint.`],
        ['Destinataires', 'Banque, clients, fournisseurs, bailleur, administrations et organismes sociaux : ______________________. À envoyer une fois l’inscription modificative faite au RCCM.'],
      ] },
  ];
}

function activityActs(v: ActivityAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('ACTIVITE', v, company);
  const single = company.legalForm === 'SARLU';
  const after = activityAfter(v);
  const regulated = v.regulated === 'NO' ? ''
    : ` ${v.regulated === 'YES' ? 'Cette activité est réglementée' : 'Si cette activité est réglementée'} : la société se conforme aux règles particulières auxquelles elle est soumise (${AU} art. 21) et ne la commence qu’après avoir rempli les conditions préalables exigées. Texte applicable : ____________ ; autorisation ou agrément exigé : ____________ ; autorité compétente : ____________ ; référence et date : ____________. L’autorisation est jointe à la demande d’inscription modificative au RCCM (AUDCG art. 47, 5°, et 52).`;
  return [
    { key: 'decision', heading: pvHeading(single, v.mode === 'ADD' ? 'extension de l’objet social' : 'modification de l’objet social'), title: header(company, v.rccm), refs: refsOf(rule.refs), signers: pvSigners(single),
      sections: [
        presence(single),
        ['Première résolution — objet social', `${v.mode === 'ADD' ? `L’objet social, actuellement « ${v.currentActivity} », est étendu à l’activité suivante : « ${v.newActivity} »` : `L’objet social, actuellement « ${v.currentActivity} », est remplacé par : « ${v.newActivity} »`}, à compter du ${date(v.effectiveDate)}. L’objet se modifie dans les conditions prévues pour la modification des statuts (${AU} art. 22). ${single ? 'L’associé unique déclare' : 'Les associés déclarent'} que cette activité est licite (${AU} art. 20).${regulated}\n${vote(single, 'statutes')}`],
        ['Deuxième résolution — modification des statuts', `En conséquence, l’article des statuts relatif à l’objet social est rédigé comme indiqué dans le document « Statuts — article Objet » joint.\n${vote(single, 'statutes')}`],
        ['Troisième résolution — pouvoirs', powers[1]],
      ] },
    { key: 'statutes', heading: 'Statuts — nouvelle rédaction de l’article « Objet »', title: header(company, v.rccm), refs: refsOf(['art. 19', 'art. 20', 'art. 21', 'art. 22']), signers: ['Le gérant (certifié conforme)'],
      sections: [
        ['Article « Objet » (nouvelle rédaction)', `La société a pour objet, ${NATIONAL_LAW[company.country]!.inCountry} et à l’étranger : ${after}. Et, plus généralement, toutes opérations commerciales, financières, mobilières ou immobilières se rattachant directement à cet objet ou de nature à en faciliter la réalisation, dans le respect des règles propres aux activités réglementées (${AU} art. 19 à 21).`],
        restOfStatutes,
      ] },
  ];
}

function reductionActs(r: ReductionAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('REDUCTION', r, company);
  const single = company.legalForm === 'SARLU';
  const f = reductionFigures(r);
  const refund = r.cause === 'REFUND';
  const buyback = refund && r.method === 'PARTS';
  const who = single ? 'l’associé unique' : 'les associés';
  const how = r.method === 'NOMINAL'
    ? `par la baisse de la valeur de chacune des ${r.currentParts} parts sociales, de ${fcfa(f.nominal)} à ${fcfa(f.newNominal)} ; ${single ? 'l’associé unique conserve ses' : 'chaque associé garde le même nombre de'} parts`
    : buyback ? `par le rachat puis l’annulation de ${f.cancelledParts} parts sociales de ${fcfa(f.nominal)} chacune ; le capital sera alors divisé en ${f.totalParts} parts`
    : `par l’annulation de ${f.cancelledParts} parts sociales de ${fcfa(f.nominal)} chacune ; le capital est alors divisé en ${f.totalParts} parts`;
  const n = { i: 0 };
  const ord = () => ['Première', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième', 'Sixième', 'Septième', 'Huitième'][n.i++]!;
  const sections: [string, string][] = [presence(single, r.currentParts)];
  sections.push(['Commissaire aux comptes', r.hasAuditor
    ? `Le projet de réduction a été communiqué au commissaire aux comptes dans les trente (30) jours précédant la décision ; son appréciation sur les causes et conditions de la réduction est annexée (${AU} art. 367).`
    : `La société n’a pas de commissaire aux comptes. S’il en existait un, le projet devrait lui être communiqué dans les trente (30) jours précédant la décision (${AU} art. 367).${single ? '' : ' En cas de consultation écrite, le projet de réduction est adressé aux associés dans les conditions de l’article 340 (même article).'}`]);
  sections.push([`${ord()} résolution — réduction du capital`, `${refund ? 'Sans que cette réduction soit motivée par des pertes' : `Au vu des états financiers approuvés le ${date(r.accountsDate!)}, qui font apparaître des pertes de ${fcfa(r.lossesAmount!)}`}, ${who} ${single ? 'décide' : 'décident'} de réduire le capital social de ${fcfa(r.amount)}, pour le ramener de ${fcfa(r.currentCapital)} à ${fcfa(f.newCapital)}, ${how} (${AU} art. 67 et 367). ${refund
    ? (buyback ? `Le prix total de rachat est fixé à ${fcfa(r.amount)} ; son paiement constitue le versement fait aux associés au titre de l’opération, sans autre remboursement. La réalisation intervient dans les conditions de la résolution relative aux créanciers.` : `La somme de ${fcfa(r.amount)} sera versée ${single ? 'à l’associé unique' : 'aux associés à proportion de leurs parts'} lors de la réalisation de la réduction, dans les conditions de la résolution relative aux créanciers.`)
    : `Le montant de la réduction est imputé sur les pertes, qui sont ramenées à ${fcfa(r.lossesAmount! - r.amount)}.`}\n${vote(single, 'statutes')}`]);
  if (!single) sections.push([`${ord()} résolution — égalité des associés`, `${r.method === 'PARTS' ? `Le tableau annexé indique, pour chaque associé, le nombre de parts avant la réduction, les numéros et le nombre entier de parts ${buyback ? 'rachetées puis annulées' : 'annulées'}, et le nombre de parts conservées. Si une répartition proportionnelle impose des fractions de parts, les modalités doivent être revues avant l’adoption, par exemple en baissant plutôt la valeur des parts. ` : ''}La réduction s’applique à tous les associés dans la même proportion : elle ne porte pas atteinte à leur égalité ; toute délibération contraire est nulle (${AU} art. 366).`]);
  if (buyback) sections.push([`${ord()} résolution — rachat des parts à annuler`, `La réduction n’étant pas motivée par des pertes, ${who} ${single ? 'autorise' : 'autorisent'} le gérant à acheter, pour les annuler, ${f.cancelledParts} parts sociales au prix de ${fcfa(f.nominal)} chacune, soit ${fcfa(r.amount)}, auprès des associés à proportion de leurs parts (${AU} art. 367). En dehors de ce cas, l’achat de ses propres parts par la société est interdit (même article).\n${vote(single, 'statutes')}`]);
  sections.push([`${ord()} résolution — minimum légal`, company.country === 'CI'
    ? `Le capital après réduction, soit ${fcfa(f.newCapital)}, et la valeur de chaque part, soit ${fcfa(f.newNominal)}, respectent les règles applicables en Côte d’Ivoire : le capital de la SARL est librement fixé et chaque part vaut au moins 5 000 FCFA (${AU} art. 311 ; ordonnance n° 2015-770 du 9 décembre 2015), sous réserve des exigences propres aux activités réglementées. La réduction ne peut porter atteinte à l’égalité des associés (${AU} art. 366).`
    : `Le capital après réduction, soit ${fcfa(f.newCapital)}, et la valeur de chaque part, soit ${fcfa(f.newNominal)}, respectent les seuils de l’article 311 (capital d’un million de francs CFA au moins, parts de 5 000 FCFA au moins), sous réserve des dispositions nationales contraires applicables ${NATIONAL_LAW[company.country]!.inCountry}, à vérifier avant signature. La réduction ne peut ramener le capital sous le minimum légal, sauf augmentation corrélative dans la même décision (${AU} art. 368) ; à défaut, tout intéressé peut demander la dissolution de la société en justice après mise en demeure de régulariser (${AU} art. 369).`]);
  if (refund) sections.push([`${ord()} résolution — protection des créanciers`, `Un avis de la présente décision est publié dans un journal habilité à recevoir les annonces légales. Les créanciers dont la créance est antérieure à cet avis peuvent former opposition dans les trente (30) jours de sa publication. Les opérations de réduction — ${buyback ? 'rachat, annulation des parts' : 'baisse de la valeur des parts'} et versement ${single ? 'à l’associé unique' : 'aux associés'} — ne commenceront pas avant l’expiration de ce délai. En cas d’opposition, elles tiendront compte de la décision de la juridiction, qui rejette l’opposition ou ordonne le remboursement des créances ou la constitution de garanties, et ne seront exécutées qu’après ces remboursements ou garanties (${AU} art. 370). Le gérant constate alors la réalisation de la réduction.`]);
  sections.push([`${ord()} résolution — modification des statuts`, `${refund ? 'Sous réserve de la réalisation de la réduction, les' : 'Les'} articles des statuts relatifs aux apports et au capital social sont rédigés comme indiqué dans le document « Statuts — articles Apports et Capital social » joint.\n${vote(single, 'statutes')}`]);
  sections.push([`${ord()} résolution — pouvoirs`, capitalPowers]);
  const notice = (body: [string, string][]): ActDoc => ({ key: 'notice', heading: 'Avis de réduction du capital (à publier dans un journal habilité à recevoir les annonces légales)', title: header(company, r.rccm, undefined, r.currentCapital), refs: refsOf(['art. 263', 'art. 264', ...(refund ? ['art. 370'] : [])]), signers: ['Le gérant'],
    sections: [
      ['Avis', `${company.name}, ${company.legalForm}, au capital de ${fcfa(r.currentCapital)}, siège : ${company.city}, RCCM ${r.rccm}. Par décision du ${date(r.effectiveDate)}, ${who} ${single ? 'a' : 'ont'} décidé de réduire le capital de ${fcfa(r.amount)}, pour le ramener à ${fcfa(f.newCapital)}, ${r.method === 'NOMINAL' ? 'par baisse de la valeur des parts' : buyback ? 'par rachat et annulation de parts' : 'par annulation de parts'}. ${refund ? 'Cette réduction n’est pas motivée par des pertes.' : 'Cette réduction est motivée par des pertes.'}`],
      ...body,
      ['Publications antérieures', `Journal : ____________ ; date : ____________ ; numéro : ____________ ; lieu de publication : ____________. Autres mentions exigées par les articles 262 et 263 : ______________________ (${AU} art. 263).`],
      ['Publication', 'Journal : ______________________ · Date de publication : ____________.'],
    ] });
  const acts: ActDoc[] = [
    { key: 'decision', heading: pvHeading(single, 'réduction du capital social'), title: header(company, r.rccm, undefined, r.currentCapital), refs: refsOf([...rule.refs, 'art. 263', 'art. 264']), signers: pvSigners(single), sections },
    { key: 'statutes', heading: 'Statuts — nouvelle rédaction des articles « Apports » et « Capital social »', title: header(company, r.rccm, undefined, f.newCapital), refs: refsOf(['art. 67', 'art. 311', 'art. 367', ...(refund ? ['art. 370'] : [])]), signers: ['Le gérant (certifié conforme)'],
      sections: [
        ['Article « Apports » (ajout)', refund
          ? `Par décision du ${date(r.effectiveDate)}, une réduction du capital de ${fcfa(r.amount)} non motivée par des pertes a été décidée, ${r.method === 'NOMINAL' ? 'par baisse de la valeur des parts' : `par rachat et annulation de ${f.cancelledParts} parts`}. Sa réalisation a été constatée par le gérant le ____________, après l’expiration du délai d’opposition des créanciers.`
          : `Par décision du ${date(r.effectiveDate)}, le capital a été réduit de ${fcfa(r.amount)} par imputation sur les pertes, ${r.method === 'NOMINAL' ? 'par baisse de la valeur des parts' : `par annulation de ${f.cancelledParts} parts`}.`],
        ['Article « Capital social » (nouvelle rédaction)', `Le capital social est fixé à ${fcfa(f.newCapital)}. Il est divisé en ${f.totalParts} parts sociales de ${fcfa(f.newNominal)} chacune, ${single ? 'toutes attribuées à l’associé unique, ______________________' : r.method === 'NOMINAL' ? 'réparties entre les associés comme avant la réduction' : 'réparties entre les associés comme indiqué au tableau annexé à la décision de réduction'}.`],
        restOfStatutes,
      ] },
    notice(refund ? [['Créanciers', `Les créanciers dont la créance est antérieure à la date de publication du présent avis peuvent former opposition à la réduction dans les trente (30) jours de cette publication. L’opposition est signifiée à la société, à son siège social, par exploit d’huissier, ou lui est notifiée par tout moyen permettant d’établir sa réception effective. Juridiction compétente : ______________________ (${AU} art. 370).`]] : []),
  ];
  if (refund) acts.push({ key: 'completion', heading: 'Décision du gérant constatant la réalisation de la réduction du capital', title: header(company, r.rccm, undefined, r.currentCapital), refs: refsOf(['art. 370']), signers: ['Le gérant'],
    sections: [
      ['Constat', `Je soussigné(e), gérant de la société ${company.name}, constate que l’avis de réduction du capital a été publié le ____________ dans ______________________ et que le délai d’opposition de trente (30) jours est expiré. Aucune opposition n’a été formée / les oppositions ont été rejetées / les remboursements ou garanties ordonnés ont été exécutés ou constitués, comme le montrent les pièces annexées (conserver la mention applicable) (${AU} art. 370).`],
      ['Réalisation', `La réduction du capital de ${fcfa(r.amount)} décidée le ${date(r.effectiveDate)} est réalisée à la date de la présente décision : le capital est de ${fcfa(f.newCapital)}. ${buyback ? `Les ${f.cancelledParts} parts rachetées au prix total de ${fcfa(r.amount)} sont annulées.` : `La somme de ${fcfa(r.amount)} est versée ${single ? 'à l’associé unique' : 'aux associés à proportion de leurs parts'}.`}`],
      ['Formalités', `${powers[1]} La présente décision est jointe aux pièces déposées au greffe pour l’inscription modificative.`],
    ] });
  return acts;
}

function dissolutionActs(d: DissolutionAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('DISSOLUTION', d, company);
  const single = company.legalForm === 'SARLU';
  const who = single ? 'l’associé unique' : 'les associés';
  const Who = single ? 'L’associé unique' : 'Les associés';
  const decides = single ? 'décide' : 'décident';
  const reason = `Motif déclaré : ${DISSOLUTION_REASONS[d.reason].toLowerCase()}.${d.reason === 'LOSSES' ? ` Si les capitaux propres sont devenus inférieurs à la moitié du capital social, la présente décision répond à la consultation prévue à l’article 371 (${AU} art. 371).` : ''}`;
  const auditor: [string, string][] = d.hasAuditor ? [['Commissaire aux comptes', `Le commissaire aux comptes a été informé du projet ; la dissolution ne met pas fin à ses fonctions (${AU} art. 225).`]] : [];
  const rccmWhere = 'Registre du commerce et du crédit mobilier de ______________________';
  if (isTransfer(d)) {
    const owner = `${d.ownerName}, société représentée par ______________________, agissant en qualité de ______________________`;
    return [
      { key: 'decision', heading: pvHeading(true, 'dissolution anticipée sans liquidation'), title: header(company, d.rccm), refs: refsOf(rule.refs), signers: [`${d.ownerName} (associé unique), par son représentant`],
        sections: [
          presence(true),
          ...auditor,
          ['Première décision — dissolution anticipée', `L’associé unique, ${owner}, décide la dissolution anticipée de la société à compter du ${date(d.effectiveDate)} (${AU} art. 200, 4°, et 384). ${reason}\nDécision prise par l’associé unique.`],
          ['Deuxième décision — transmission du patrimoine', `Tous les titres étant détenus par un seul associé, personne morale, la dissolution entraîne la transmission universelle du patrimoine de la société à ${d.ownerName}, sans qu’il y ait lieu à liquidation (${AU} art. 201). Les créanciers peuvent faire opposition à la dissolution devant la juridiction compétente dans le délai de trente (30) jours à compter de sa publication ; la juridiction rejette l’opposition ou ordonne soit le remboursement des créances, soit la constitution de garanties si la société en offre et si elles sont jugées suffisantes. La transmission du patrimoine n’est réalisée et la société ne disparaît qu’à l’issue de ce délai ou, le cas échéant, lorsque l’opposition a été rejetée, les créances remboursées ou les garanties constituées (${AU} art. 201).\nDécision prise par l’associé unique.`],
          ['Troisième décision — pouvoirs', `Tous pouvoirs sont donnés au gérant, ou au porteur d’une copie de la présente décision, pour publier un avis de dissolution dans un journal habilité à recevoir les annonces légales du lieu du siège, déposer la présente décision au registre du commerce et du crédit mobilier, demander l’inscription modificative dans les trente (30) jours (${AU} art. 201 et 202 ; AUDCG art. 52), puis, la transmission réalisée, demander la radiation de la société.`],
        ] },
      { key: 'notice', heading: 'Avis de dissolution sans liquidation (à publier dans un journal habilité à recevoir les annonces légales)', title: header(company, d.rccm), refs: refsOf(['art. 201', 'art. 202']), signers: ['Le gérant'],
        sections: [
          ['Avis', `${company.name}, ${company.legalForm}, au capital de ______ FCFA, siège : ${company.city}, RCCM ${d.rccm}. Par décision du ${date(d.effectiveDate)}, l’associé unique, ${d.ownerName}, a décidé la dissolution anticipée de la société, qui entraîne la transmission universelle de son patrimoine à ${d.ownerName}, sans liquidation (${AU} art. 201).`],
          ['Créanciers', `Les créanciers peuvent faire opposition à la dissolution devant ______________________ (juridiction compétente) dans les trente (30) jours de la publication du présent avis (${AU} art. 201).`],
          ['Dépôt', `Les actes sont déposés au ${rccmWhere}.`],
          ['Publication', 'Journal : ______________________ · Date de publication : ____________.'],
        ] },
      { key: 'completion', heading: 'Déclaration constatant la transmission du patrimoine', title: header(company, d.rccm), refs: refsOf(['art. 201']), signers: ['Le gérant', `${d.ownerName} (associé unique), par son représentant`],
        sections: [
          ['Constat', `Les soussignés constatent que l’avis de dissolution a été publié le ____________ dans ______________________ et que le délai d’opposition de trente (30) jours est expiré. Aucune opposition n’a été formée / les oppositions ont été rejetées / les remboursements ou garanties ordonnés ont été exécutés ou constitués, comme le montrent les pièces annexées (conserver la mention applicable) (${AU} art. 201).`],
          ['Transmission', `La transmission universelle du patrimoine de la société à ${d.ownerName} est réalisée à la date de la présente déclaration ; la société disparaît (${AU} art. 201). La radiation de la société est demandée au registre du commerce et du crédit mobilier.`],
        ] },
    ];
  }
  const l = d.liquidator!;
  const sections: [string, string][] = [
    presence(single),
    ...auditor,
    ['Première résolution — dissolution anticipée', `${Who} ${decides} la dissolution anticipée de la société à compter du ${date(d.effectiveDate)}. La dissolution est décidée dans les conditions prévues pour modifier les statuts (${AU} art. 200, 4°, 358 et 384). ${reason} La société est en liquidation dès ce jour (${AU} art. 201 et 204) ; sa personnalité morale subsiste pour les besoins de la liquidation jusqu’à la publication de la clôture de celle-ci (${AU} art. 205). La dissolution n’a d’effet à l’égard des tiers qu’à compter de sa publication par avis dans un journal habilité à recevoir les annonces légales (${AU} art. 201). La mention « société en liquidation » et le nom du liquidateur figurent sur tous les actes et documents de la société destinés aux tiers (${AU} art. 204).\n${vote(single, 'statutes')}`],
    ['Deuxième résolution — nomination du liquidateur', `${l.name}, demeurant ${l.address}, ${l.isAssociate ? 'associé(e)' : 'non associé(e)'}, est nommé(e) liquidateur de la société (${AU} art. 206 et 207). La clôture de la liquidation doit intervenir dans un délai de trois (3) ans à compter de la dissolution (${AU} art. 216). ${l.fee === null ? 'Ses fonctions ne sont pas rémunérées' : `Sa rémunération est fixée à ${fcfa(l.fee)}`} (${AU} art. 210). Le liquidateur représente la société pour tous les actes de la liquidation ; il a les pouvoirs les plus étendus pour réaliser l’actif, même à l’amiable, payer les créanciers et répartir le solde disponible entre les associés ; il ne peut continuer les affaires en cours ou en engager de nouvelles, pour les besoins de la liquidation, qu’avec l’autorisation de la juridiction compétente (${AU} art. 230 et 231). Sauf consentement unanime des associés, aucun bien de la société ne peut être cédé à une personne qui en a été gérant ou commissaire aux comptes sans l’autorisation de la juridiction compétente ; toute cession au liquidateur, à ses employés ou à leurs conjoints, ascendants ou descendants est interdite (${AU} art. 213 et 214). Les fonctions du gérant prennent fin à compter de ce jour : il remet au liquidateur les documents, les biens et les moyens de paiement de la société.\n${vote(single, 'liquidator')}`],
    ['Troisième résolution — siège de la liquidation et suite des opérations', `La correspondance doit être adressée, et les actes et documents concernant la liquidation doivent être notifiés, à l’adresse suivante : ${d.correspondence} (${AU} art. 266, 9°). Dans les six (6) mois de sa nomination, le liquidateur ${single ? 'consulte l’associé unique et lui fait' : 'convoque les associés et leur fait'} rapport sur la situation de l’actif et du passif, la poursuite des opérations et le délai nécessaire pour les terminer (${AU} art. 228) ; dans les trois (3) mois de la clôture de chaque exercice, il établit les états financiers de synthèse et un rapport écrit sur les opérations de la liquidation (${AU} art. 232). En fin de liquidation, ${who} ${single ? 'statue' : 'statuent'} sur les comptes définitifs, le quitus et la décharge du liquidateur et ${single ? 'constate' : 'constatent'} la clôture (${AU} art. 217) ; le liquidateur demande la radiation de la société au registre du commerce et du crédit mobilier dans le délai d’un (1) mois à compter de la publication de la clôture (${AU} art. 220).\n${vote(single, 'liquidator')}`],
    ['Quatrième résolution — pouvoirs', `Tous pouvoirs sont donnés au liquidateur, ou au porteur d’une copie du présent procès-verbal, pour publier dans le délai d’un (1) mois un avis de dissolution et de nomination du liquidateur dans un journal habilité à recevoir les annonces légales (${AU} art. 201, 202 et 266), déposer le présent procès-verbal au registre du commerce et du crédit mobilier et demander l’inscription modificative dans les trente (30) jours (${AU} art. 202 ; AUDCG art. 52).`],
  ];
  return [
    { key: 'decision', heading: pvHeading(single, 'dissolution anticipée et nomination du liquidateur'), title: header(company, d.rccm), refs: refsOf(rule.refs), signers: pvSigners(single), sections },
    { key: 'acceptance', heading: 'Acceptation des fonctions de liquidateur', title: header(company, d.rccm), refs: refsOf(['art. 204', 'art. 207', 'art. 221']), signers: [l.name],
      sections: [
        ['Acceptation', `Je soussigné(e) ${l.name}, demeurant ${l.address}, déclare accepter les fonctions de liquidateur de la société ${company.name}, à compter du ${date(d.effectiveDate)}, et n’être frappé(e) d’aucune interdiction, déchéance ou incompatibilité m’empêchant de les exercer.`],
        ['Engagements', `Je m’engage à faire figurer la mention « société en liquidation » et mon nom sur tous les actes et documents de la société destinés aux tiers (${AU} art. 204), et je sais que je suis responsable, à l’égard de la société comme des tiers, des conséquences dommageables des fautes commises dans l’exercice de mes fonctions (${AU} art. 221).`],
      ] },
    { key: 'notice', heading: 'Avis de dissolution anticipée et de nomination du liquidateur (à publier dans un journal habilité à recevoir les annonces légales)', title: header(company, d.rccm), refs: refsOf(['art. 201', 'art. 202', 'art. 266']), signers: ['Le liquidateur'],
      sections: [
        ['Avis', `1° Dénomination : ${company.name} (sigle : ______). 2° Forme : ${company.legalForm === 'SARLU' ? 'société à responsabilité limitée unipersonnelle' : 'société à responsabilité limitée'}, société en liquidation. 3° Capital : ______ FCFA. 4° Siège : ${company.city}, ______________________. 5° RCCM : ${d.rccm}. 6° Cause de la liquidation : dissolution anticipée décidée par ${who} le ${date(d.effectiveDate)}. 7° Liquidateur : ${l.name}, demeurant ${l.address}. 8° Limitations de ses pouvoirs : néant / ______________________ (rayer la mention inutile). 9° Adresse de la correspondance et des notifications : ${d.correspondence}. 10° Dépôt des actes et pièces relatifs à la liquidation : ${rccmWhere} (${AU} art. 266).`],
        ['Publication', 'Journal : ______________________ · Date de publication : ____________.'],
      ] },
  ];
}

function closingActs(c: ClosingAnswers, company: ActCompany): ActDoc[] {
  const rule = decisionRule('CLOTURE', c, company);
  const single = company.legalForm === 'SARLU';
  const d = c.dissolution;
  const inCountry = NATIONAL_LAW[company.country]!.inCountry;
  const rccmWhere = 'Registre du commerce et du crédit mobilier de ______________________';
  if (d.transfer) {
    return [{ key: 'radiation', heading: 'Demande de radiation après transmission universelle du patrimoine', title: header(company, c.rccm), refs: refsOf(rule.refs), signers: [`${d.ownerName} (associé unique), par son représentant`, 'Le gérant'],
      sections: [
        ['Demande', `Les soussignés, ${d.ownerName}, associé unique, représenté par ______________________, agissant en qualité de ______________________, et le gérant de la société ${company.name}, demandent au greffe la radiation de la société au ${rccmWhere}.`],
        ['Motif', `La dissolution anticipée sans liquidation a été décidée le ${date(d.date)} et publiée le ____________ dans ______________________. Le délai d’opposition de trente (30) jours a expiré le ____________ ; ${c.oppositions === 'NONE' ? 'aucune opposition n’a été formée' : 'les oppositions formées ont été rejetées, ou les créances remboursées ou garanties, comme le montrent les pièces jointes'}. La transmission universelle du patrimoine à ${d.ownerName} est réalisée depuis le ${date(c.closingDate)} et la société a disparu (${AU} art. 201).`],
        ['Pièces jointes', `Décision de dissolution ; avis publié ; déclaration constatant la transmission du patrimoine ; ${c.oppositions === 'NONE' ? 'justificatif d’absence d’opposition' : 'décisions de justice ou justificatifs de paiement ou de garantie'} ; formulaire du greffe : ______________________.`],
      ] }];
  }
  const liq = d.liquidatorName!;
  const inLiq: ActCompany = { ...company, name: `${company.name}, société en liquidation` };
  const who = single ? 'l’associé unique' : 'les associés';
  const Who = single ? 'L’associé unique' : 'Les associés';
  const v = (s: boolean) => vote(s, 'closing');
  const balance = c.outcome === 'BALANCE';
  const n = { i: 0 };
  const ord = () => ['Première', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième'][n.i++]!;
  // En liquidation, le gérant n'est plus en fonctions : la consultation écrite est signée par le liquidateur.
  const pres = presence(single);
  const sections: [string, string][] = [
    [pres[0], pres[1].replace('signé par le ou les gérants', 'signé par le liquidateur')],
    ['Rapport du liquidateur', `${liq}, liquidateur nommé le ${date(d.date)}, présente ses comptes de fin de liquidation arrêtés au ${date(c.accountsDate!)} et son rapport sur les opérations de la liquidation : actif réalisé ______ FCFA ; dettes payées ______ FCFA ; frais de liquidation ______ FCFA ; ${balance ? `solde disponible ${fcfa(c.balance!)}` : 'aucun solde disponible'}. Toutes les dettes de la société sont payées.`],
    [`${ord()} résolution — comptes de fin de liquidation`, `${Who}, après avoir pris connaissance du rapport du liquidateur, ${single ? 'approuve' : 'approuvent'} les comptes de fin de liquidation arrêtés au ${date(c.accountsDate!)} (${AU} art. 217).\n${v(single)}`],
    [`${ord()} résolution — quitus et décharge du liquidateur`, `${Who} ${single ? 'donne' : 'donnent'} quitus de sa gestion à ${liq} et le ${single ? 'décharge' : 'déchargent'} de son mandat de liquidateur (${AU} art. 217). L’action en responsabilité contre le liquidateur se prescrit par trois (3) ans à compter du fait dommageable ou, s’il a été dissimulé, de sa révélation (${AU} art. 221).\n${v(single)}`],
  ];
  if (balance) sections.push([`${ord()} résolution — partage`, `Le solde disponible de ${fcfa(c.balance!)} sert d’abord à rembourser la valeur nominale des parts sociales ; le surplus est ${single ? 'attribué à l’associé unique' : `partagé entre les associés dans les mêmes proportions que leur participation au capital, sauf clause contraire des statuts, comme indiqué au tableau de partage joint`} (${AU} art. 237). La décision de partage est publiée dans le journal ayant reçu l’avis de nomination du liquidateur (${AU} art. 238). Les sommes sont déposées, dans les quinze (15) jours de la présente décision, sur un compte ouvert au nom de la société en liquidation dans une banque domiciliée ${inCountry} (${AU} art. 239) ; celles qui n’ont pu être versées sont déposées, un (1) an après la clôture, sur un compte séquestre ouvert auprès du Trésor public (${AU} art. 240).\n${v(single)}`]);
  sections.push([`${ord()} résolution — clôture de la liquidation`, `${Who} ${single ? 'constate' : 'constatent'} la clôture de la liquidation à la date du ${date(c.closingDate)}${balance ? '' : ' ; aucune somme ne reste à partager'}. La personnalité morale de la société prend fin à la publication de la clôture (${AU} art. 205).\n${v(single)}`]);
  sections.push([`${ord()} résolution — pouvoirs`, `Tous pouvoirs sont donnés au liquidateur pour déposer les comptes de fin de liquidation et la présente décision au registre du commerce et du crédit mobilier (${AU} art. 219), publier l’avis de clôture qu’il signe dans le journal ayant reçu l’avis de sa nomination ou, à défaut, dans un journal habilité à recevoir les annonces légales (${AU} art. 268), puis demander la radiation de la société dans le délai d’un (1) mois à compter de cette publication (${AU} art. 220).`]);
  const acts: ActDoc[] = [
    { key: 'decision', heading: pvHeading(single, 'clôture de la liquidation'), title: header(inLiq, c.rccm), refs: refsOf([...rule.refs, 'art. 221']), signers: single ? pvSigners(true) : ['Chacun des associés présents (assemblée)', `${liq}, liquidateur (consultation écrite)`], sections },
    { key: 'accounts', heading: 'Comptes de fin de liquidation', title: header(inLiq, c.rccm), refs: refsOf(['art. 217', 'art. 219']), signers: [`${liq} (liquidateur)`],
      sections: [
        ['Période', `Du ${date(d.date)} (dissolution) au ${date(c.accountsDate!)}.`],
        ['Actif réalisé', 'Biens vendus et créances encaissées (détail joint) : ______________________ · Total : ______ FCFA.'],
        ['Dettes payées', 'Créanciers payés (détail joint) : ______________________ · Total : ______ FCFA.'],
        ['Frais de liquidation', 'Publications, greffe, honoraires, autres : ______ FCFA.'],
        ['Solde', balance ? `${fcfa(c.balance!)} à partager (${AU} art. 237).` : 'Aucun solde à partager.'],
        ['Certification', `Je certifie ces comptes sincères et complets, et qu’aucune dette de la société ne reste impayée.`],
      ] },
  ];
  if (balance && !single) acts.push({ key: 'sharing', heading: 'Tableau de partage', title: header(inLiq, c.rccm), refs: refsOf(['art. 237', 'art. 238', 'art. 239']), signers: [`${liq} (liquidateur)`],
    sections: [
      ['Associés', 'Pour chaque associé : nom ______ · parts ______ · valeur nominale remboursée ______ FCFA · part du surplus ______ FCFA · total ______ FCFA.'],
      ['Total', `${fcfa(c.balance!)} : valeur nominale des parts remboursée d’abord, surplus partagé selon la participation au capital, sauf clause contraire des statuts (${AU} art. 237).`],
    ] });
  acts.push({ key: 'notice', heading: 'Avis de clôture de la liquidation (à publier dans le journal ayant reçu l’avis de nomination du liquidateur)', title: header(inLiq, c.rccm), refs: refsOf(['art. 266', 'art. 268']), signers: [`${liq} (liquidateur)`],
    sections: [
      ['Avis', `1° Dénomination : ${company.name} (sigle : ______). 2° Forme : ${single ? 'société à responsabilité limitée unipersonnelle' : 'société à responsabilité limitée'}, société en liquidation. 3° Capital : ______ FCFA. 4° Siège : ${company.city}, ______________________. 5° RCCM : ${c.rccm}. 7° Liquidateur : ${liq}, demeurant ______________________. Les comptes de fin de liquidation ont été approuvés par ${single ? 'décision de l’associé unique' : 'l’assemblée de clôture'} du ${date(c.closingDate)}, tenue à ______________________ ; la clôture de la liquidation a été constatée à cette date. Les comptes du liquidateur sont déposés au ${rccmWhere} (${AU} art. 268).`],
      ['Publication', 'Journal : ______________________ · Date de publication : ____________.'],
    ] });
  acts.push({ key: 'radiation', heading: 'Demande de radiation de la société', title: header(inLiq, c.rccm), refs: refsOf(['art. 219', 'art. 220']), signers: [`${liq} (liquidateur)`],
    sections: [
      ['Demande', `Je soussigné(e) ${liq}, liquidateur de la société ${company.name}, demande au greffe la radiation de la société au ${rccmWhere}, dans le délai d’un (1) mois à compter de la publication de la clôture (${AU} art. 220).`],
      ['Pièces jointes', `Décision de clôture du ${date(c.closingDate)} ; comptes de fin de liquidation (${AU} art. 219) ; avis de clôture publié le ____________ dans ______________________ ; formulaire du greffe : ______________________.`],
    ] });
  return acts;
}

/** Actes en projet d'une modification. Vide hors des États de l'OHADA ou hors SARL / SARLU : jamais d'acte transposé. */
export function actsFor(type: ChangeType, a: ChangeAnswers, company: ActCompany): ActDoc[] {
  // Outside OHADA: national company-law acts only where the rule was read (corporateGlobal.ts), never AUSCGIE acts.
  if (!autoActsCountry(company.country)) {
    if (company.legalForm !== 'SARL') return [];
    return type === 'NOM' ? globalNameActs(a as NameAnswers, company) : type === 'SIEGE' ? globalSeatActs(a as SeatAnswers, company) : type === 'GERANT' ? globalDirectorActs(a as ManagerAnswers, company) : [];
  }
  if (!['SARL', 'SARLU'].includes(company.legalForm)) return [];
  const acts = type === 'SIEGE' ? seatActs(a as SeatAnswers, company) : type === 'GERANT' ? managerActs(a as ManagerAnswers, company) : type === 'CAPITAL' ? capitalActs(a as CapitalAnswers, company) : type === 'CESSION' ? cessionActs(a as CessionAnswers, company) : type === 'NOM' ? nameActs(a as NameAnswers, company) : type === 'ACTIVITE' ? activityActs(a as ActivityAnswers, company) : type === 'REDUCTION' ? reductionActs(a as ReductionAnswers, company) : type === 'DISSOLUTION' ? dissolutionActs(a as DissolutionAnswers, company) : type === 'CLOTURE' ? closingActs(a as ClosingAnswers, company) : [];
  // Titre court (nom du fichier), identification complète de la société en tête de chaque acte.
  return acts.map(act => ({ ...act, title: `${company.name} · RCCM ${(a as { rccm: string }).rccm}`, sections: [['La société', act.title], ...act.sections] }));
}
