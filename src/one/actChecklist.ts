// Lot C1 : liste de contrôle du juriste local avant de valider un modèle d'actes (pays × type de modification).
// « Points à vérifier » = ce qu'il contrôle dans le texte, avec l'article. « Avis requis » = les questions de droit national
// ou de pratique du greffe que Sankofa ne tranche pas : le juriste y répond par écrit avant de valider.
// Module pur, partagé par l'espace de relecture, le serveur (contrôle à l'enregistrement) et le guide imprimable.
// La liste entre dans l'empreinte du modèle : si elle change, la validation précédente ne vaut plus.
import { NATIONAL_LAW } from './nationalLaw';
import { globalNameChecklist } from './corporateGlobal';
import type { ChangeType } from './corporateChange';

export const CHECKLIST_VERSION = 'SANKOFA-CONTROLE-ACTES-2026-11 v2';
export type CheckPoint = { id: string; text: string; refs: string };
export type Opinion = { id: string; question: string; why: string };
export type Checklist = { version: string; points: CheckPoint[]; opinions: Opinion[] };

const COMMON: CheckPoint[] = [
  { id: 'c-identite', text: 'Chaque acte commence par l’identification complète de la société : dénomination, forme, siège, numéro RCCM.', refs: 'AUSCGIE art. 17' },
  { id: 'c-organe', text: 'Dans chaque variante, l’organe qui décide et la majorité citée sont exacts ; en SARLU, les décisions de l’associé unique sont consignées au registre des décisions.', refs: 'AUSCGIE art. 357 (renvoi aux art. 558 à 561), 358' },
  { id: 'c-pv', text: 'Procès-verbal : en assemblée, présents, documents, débats, votes et signature de chaque associé présent ; en consultation écrite, 15 jours pour voter, réponses annexées, signature du gérant.', refs: 'AUSCGIE art. 340, 342' },
  { id: 'c-forme', text: 'Les statuts sont modifiés dans la même forme que les statuts d’origine (acte notarié ou acte offrant des garanties d’authenticité), sauf dispositions nationales contraires.', refs: 'AUSCGIE art. 10' },
  { id: 'c-blancs', text: 'Les blancs à compléter (date, lieu, parts présentes, numéros de parts) suffisent et ne laissent aucune ambiguïté.', refs: '—' },
  { id: 'c-signataires', text: 'Les signataires de chaque acte sont les bons (gérant, associés, associé unique, cédant, cessionnaire).', refs: '—' },
  { id: 'c-rccm', text: 'La résolution « pouvoirs » prévoit l’inscription modificative au RCCM dans les 30 jours.', refs: 'AUDCG art. 52' },
  { id: 'c-officiel', text: 'Aucune phrase ne laisse croire à un dépôt, une approbation ou un certificat officiel déjà obtenu.', refs: '—' },
  { id: 'c-pays', text: 'Aucune règle d’un autre pays n’est citée ; le droit national n’apparaît que par les « lois non contraires ».', refs: 'AUSCGIE art. 1' },
];

const POINTS: Partial<Record<ChangeType, CheckPoint[]>> = {
  SIEGE: [
    { id: 's-meme-ville', text: 'Même ville : décision du gérant seul, associés informés.', refs: 'AUSCGIE art. 27 al. 2' },
    { id: 's-autre-ville', text: 'Autre ville : décision des associés aux trois quarts du capital.', refs: 'AUSCGIE art. 27 al. 1, 358' },
    { id: 's-statuts', text: 'L’article « Siège social » réécrit reprend la règle de l’art. 27.', refs: 'AUSCGIE art. 27' },
    { id: 's-local', text: 'Le justificatif du nouveau local (bail, domiciliation ou titre) est demandé.', refs: '—' },
    { id: 's-etranger', text: 'Un siège qui quitte le pays n’est pas traité par le modèle (renvoi vers un expert).', refs: '—' },
  ],
  GERANT: [
    { id: 'g-nomination', text: 'Nomination à plus de la moitié du capital, sauf majorité plus forte des statuts ; délibération nulle sans cette majorité.', refs: 'AUSCGIE art. 323' },
    { id: 'g-duree', text: 'Durée prévue par les statuts ou, à défaut, 4 ans, rééligible ; rémunération par décision distincte.', refs: 'AUSCGIE art. 324, 325' },
    { id: 'g-revocation', text: 'Révocation à plus de la moitié des parts ; dommages et intérêts possibles sans juste motif.', refs: 'AUSCGIE art. 326' },
    { id: 'g-demission', text: 'Démission : lettre jointe ; co-gérance : pouvoirs séparés sauf clause contraire.', refs: 'AUSCGIE art. 327, 328' },
    { id: 'g-statuts', text: 'Gérant nommé dans les statuts : leur mise à jour suit la majorité des trois quarts.', refs: 'AUSCGIE art. 358' },
    { id: 'g-honneur', text: 'Acceptation des fonctions, déclaration sur l’honneur et engagement de fournir le casier judiciaire.', refs: 'AUDCG art. 10, 47' },
  ],
  CAPITAL: [
    { id: 'k-majorite', text: 'Apports : trois quarts du capital ; réserves ou bénéfices incorporés : moitié des parts.', refs: 'AUSCGIE art. 358, 360' },
    { id: 'k-nominal', text: 'Parts d’au moins 5 000 FCFA ; parts nouvelles de même valeur que les anciennes.', refs: 'AUSCGIE art. 311' },
    { id: 'k-argent', text: 'Argent : moitié au moins versée, le reste dans les 2 ans ; fonds déposés ; retrait possible après 6 mois.', refs: 'AUSCGIE art. 361, 361-1, 362' },
    { id: 'k-nature', text: 'Biens : parts entièrement libérées ; commissaire aux apports au-delà de 5 000 000 FCFA ; l’apporteur ne vote pas ; responsabilité sur la valeur.', refs: 'AUSCGIE art. 311-1, 363, 364, 365' },
    { id: 'k-realisation', text: 'Augmentation réalisée par un procès-verbal, au vu du certificat du dépositaire pour l’argent.', refs: 'AUSCGIE art. 361-2' },
    { id: 'k-depot', text: 'Décision déposée au greffe dans le mois, avis au journal d’annonces légales, déclaration notariée de souscription et de versement en annexe au RCCM.', refs: 'AUSCGIE art. 263, 264' },
    { id: 'k-chiffres', text: 'Bulletins de souscription, liste des versements et numéros de parts concordent.', refs: '—' },
  ],
  CESSION: [
    { id: 'x-ecrit', text: 'Cession par écrit ; opposable à la société (signification, acte authentique ou dépôt au siège) puis aux tiers.', refs: 'AUSCGIE art. 317' },
    { id: 'x-libre', text: 'Entre associés, conjoints, ascendants et descendants : libre, sauf clause des statuts.', refs: 'AUSCGIE art. 318' },
    { id: 'x-tiers', text: 'Personne extérieure : accord des non-cédants aux trois quarts des parts (parts du cédant déduites) ; silence de 3 mois = accord.', refs: 'AUSCGIE art. 319' },
    { id: 'x-refus', text: 'Refus : rachat par les associés dans les 3 mois (prix d’accord ou à dire d’expert) ou réduction du capital avec l’accord du cédant ; sinon le cédant est libre.', refs: 'AUSCGIE art. 319, 320' },
    { id: 'x-sarlu', text: 'SARLU : vente partielle = deux associés qui décident aux trois quarts ; vente totale = l’acheteur devient associé unique et signe.', refs: 'AUSCGIE art. 357, 358' },
    { id: 'x-repartition', text: 'Garantie du cédant et nouvelle répartition des parts exactes.', refs: '—' },
  ],
  NOM: [
    { id: 'n-statuts', text: 'Dénomination dans les statuts, non déjà prise par une société immatriculée.', refs: 'AUSCGIE art. 14, 16' },
    { id: 'n-mentions', text: 'Mentions obligatoires sur les documents destinés aux tiers.', refs: 'AUSCGIE art. 17' },
    { id: 'n-majorite', text: 'Changement décidé comme une modification des statuts (trois quarts).', refs: 'AUSCGIE art. 18, 358' },
    { id: 'n-lettre', text: 'La lettre d’information n’annonce rien d’officiel et part après l’inscription au RCCM.', refs: '—' },
  ],
  ACTIVITE: [
    { id: 'a-objet', text: 'Objet déterminé, décrit et licite.', refs: 'AUSCGIE art. 19, 20' },
    { id: 'a-reglementee', text: 'Activité réglementée : exercée seulement après l’autorisation, jointe à l’inscription au RCCM.', refs: 'AUSCGIE art. 21 ; AUDCG art. 47 5°, 52' },
    { id: 'a-majorite', text: 'Changement décidé comme une modification des statuts (trois quarts).', refs: 'AUSCGIE art. 22, 358' },
    { id: 'a-mode', text: 'Ajouter garde l’activité actuelle ; remplacer la retire.', refs: '—' },
  ],
  REDUCTION: [
    { id: 'r-majorite', text: 'Réduction décidée comme une modification des statuts (trois quarts).', refs: 'AUSCGIE art. 67, 358' },
    { id: 'r-egalite', text: 'Égalité des associés respectée ; délibération contraire nulle.', refs: 'AUSCGIE art. 366' },
    { id: 'r-methode', text: 'Baisse de la valeur ou du nombre de parts ; rachat par la société seulement hors pertes, sur autorisation donnée au gérant.', refs: 'AUSCGIE art. 367' },
    { id: 'r-cac', text: 'Commissaire aux comptes : projet communiqué 30 jours avant la décision.', refs: 'AUSCGIE art. 367' },
    { id: 'r-minimum', text: 'Jamais sous le minimum légal, sauf augmentation dans la même décision ; parts d’au moins 5 000 FCFA.', refs: 'AUSCGIE art. 311, 368, 369' },
    { id: 'r-creanciers', text: 'Hors pertes : avis au journal d’annonces légales, 30 jours d’opposition, rien n’est réalisé ni remboursé avant.', refs: 'AUSCGIE art. 370' },
    { id: 'r-depot', text: 'Décision déposée au greffe dans le mois, sans attendre la réalisation ; avis au journal d’annonces légales, même pour des pertes.', refs: 'AUSCGIE art. 263, 264' },
    { id: 'r-pertes', text: 'Pertes : au vu des comptes approuvés, réduction au plus égale aux pertes.', refs: 'AUSCGIE art. 371, 372' },
  ],
  DISSOLUTION: [
    { id: 'd-decision', text: 'Dissolution anticipée décidée comme une modification des statuts (trois quarts) ; en SARLU, par l’associé unique.', refs: 'AUSCGIE art. 200 4°, 358, 384' },
    { id: 'd-liquidation', text: 'Plusieurs associés ou associé unique personne physique : liquidation de plein droit ; mention « société en liquidation » et nom du liquidateur sur tous les documents ; personnalité morale maintenue jusqu’à la clôture.', refs: 'AUSCGIE art. 201, 204, 205' },
    { id: 'd-liquidateur', text: 'Liquidateur nommé à la majorité en capital, associé ou non, personne morale possible ; rémunération fixée par la décision ; acceptation signée.', refs: 'AUSCGIE art. 206, 207, 210' },
    { id: 'd-pouvoirs', text: 'Pouvoirs du liquidateur, interdictions de cession, rapport dans les 6 mois, comptes annuels, clôture dans les 3 ans.', refs: 'AUSCGIE art. 213, 214, 216, 228, 230, 231, 232' },
    { id: 'd-transmission', text: 'Associé unique société : transmission universelle du patrimoine sans liquidation, 30 jours d’opposition des créanciers, disparition seulement à l’issue.', refs: 'AUSCGIE art. 201' },
    { id: 'd-publicite', text: 'Avis au journal d’annonces légales dans le mois avec les 10 mentions de l’art. 266, dépôt de la décision au RCCM, inscription modificative.', refs: 'AUSCGIE art. 201, 202, 266 ; AUDCG art. 52' },
    { id: 'd-cac', text: 'Commissaire aux comptes : ses fonctions continuent pendant la liquidation.', refs: 'AUSCGIE art. 225' },
    { id: 'd-cloture', text: 'La clôture (comptes définitifs, quitus, radiation dans le mois) n’est pas produite par ce modèle et n’est jamais annoncée comme faite.', refs: 'AUSCGIE art. 217 à 220' },
  ],
  CLOTURE: [
    { id: 'l-assemblee', text: 'Décision de clôture : comptes de fin de liquidation approuvés, quitus et décharge du liquidateur, clôture constatée.', refs: 'AUSCGIE art. 217' },
    { id: 'l-juge', text: 'Assemblée impossible ou comptes refusés, dettes impayées, ou plus de 3 ans après la fermeture : le modèle ne s’applique pas (renvoi vers un expert).', refs: 'AUSCGIE art. 216, 218' },
    { id: 'l-partage', text: 'Partage : valeur nominale des parts remboursée d’abord, surplus selon la participation au capital sauf clause contraire ; publication, dépôt des sommes en 15 jours, Trésor après 1 an.', refs: 'AUSCGIE art. 237 à 240' },
    { id: 'l-depot', text: 'Comptes de fin de liquidation et décision déposés au RCCM.', refs: 'AUSCGIE art. 219' },
    { id: 'l-avis', text: 'Avis de clôture signé par le liquidateur, publié dans le journal de l’avis de nomination, avec les mentions de l’art. 268.', refs: 'AUSCGIE art. 266, 268' },
    { id: 'l-radiation', text: 'Radiation demandée dans le mois de la publication de la clôture ; personnalité morale jusqu’à cette publication.', refs: 'AUSCGIE art. 205, 220' },
    { id: 'l-transmission', text: 'Associé unique société : radiation demandée seulement après le délai d’opposition et le règlement des oppositions.', refs: 'AUSCGIE art. 201' },
  ],
};

function opinionsFor(country: string, type: ChangeType): Opinion[] {
  const law = NATIONAL_LAW[country];
  const inC = law?.inCountry ?? 'dans ce pays';
  const common: Opinion[] = [
    { id: 'o-enregistrement', question: `Droits d’enregistrement et timbre des procès-verbaux et statuts modifiés ${inC} : quelle règle, et qui paie ?`, why: 'Sankofa ne les calcule pas et ne doit pas les inventer.' },
    { id: 'o-forme', question: `Modification des statuts ${inC} : acte notarié obligatoire, ou acte sous seing privé déposé au rang des minutes d’un notaire (art. 10 « sauf dispositions nationales contraires ») ?`, why: 'Les statuts mis à jour sont produits comme projets à signer, sans notaire.' },
    { id: 'o-greffe', question: 'Le greffe demande-t-il d’autres pièces que la liste affichée au client (formulaire, nombre d’exemplaires, signatures légalisées) ?', why: 'La liste des pièces est montrée au client avant le dépôt.' },
  ];
  const specific: Partial<Record<ChangeType, Opinion[]>> = {
    SIEGE: [
      ...(country === 'CI' ? [{ id: 'o-abidjan', question: 'À Abidjan, passer d’une commune à une autre (ex. Cocody → Plateau) est-il un transfert « dans la même ville » (art. 27 al. 2) ?', why: 'Le modèle compare seulement le nom de la ville écrit par le client.' }] : []),
      { id: 'o-ressort', question: 'Si le nouveau siège dépend d’un autre tribunal de commerce, quelle démarche pour le dossier RCCM ?', why: 'Le modèle prévoit une seule inscription modificative.' },
      { id: 'o-bail', question: `Le bail du nouveau local doit-il être enregistré avant le dépôt ${inC} ?`, why: 'Le bail est demandé comme justificatif du local.' },
    ],
    GERANT: [
      { id: 'o-double-majorite', question: 'Gérant nommé dans les statuts : faut-il, comme dans le modèle, la majorité de l’art. 323 pour la nomination et celle de l’art. 358 pour les statuts ?', why: 'Le modèle fait voter les deux majorités.' },
      { id: 'o-etranger', question: `Gérant étranger : faut-il ${inC} une pièce de plus (titre de séjour, carte de commerçant étranger…) ?`, why: 'La liste des pièces ne le prévoit pas aujourd’hui.' },
    ],
    CAPITAL: [
      { id: 'o-souscription', question: 'Le greffe exige-t-il une déclaration notariée de souscription et de versement, ou la liste signée du gérant suffit-elle ?', why: 'Le modèle produit une liste signée par le gérant.' },
      { id: 'o-depositaire', question: `Quels dépositaires des fonds sont admis ${inC} (banque, microfinance agréée, notaire) ?`, why: 'Le client écrit librement le nom du dépositaire.' },
    ],
    CESSION: [
      { id: 'o-forme', question: `Un acte sous seing privé enregistré suffit-il ${inC}, ou un acte notarié est-il exigé ?`, why: 'Le modèle est un acte sous seing privé.' },
      { id: 'o-droits-cession', question: `Droits d’enregistrement de la cession de parts ${inC} : taux, base et délai à indiquer au client ?`, why: 'L’acte met les frais à la charge de l’acheteur, sans montant.' },
    ],
    NOM: [
      { id: 'o-oapi', question: 'La recherche du nom se fait-elle seulement au RCCM, ou aussi à l’OAPI (nom commercial, marque) ?', why: 'Le modèle ne vise que le RCCM (art. 16).' },
    ],
    ACTIVITE: [
      { id: 'o-autorites', question: `Quelles activités sont réglementées ${inC} et quelle autorité délivre chaque autorisation ?`, why: 'Le client répond seul « oui / non / je ne sais pas » ; aucune autorité n’est citée.' },
      { id: 'o-fiscal', question: 'Le changement d’activité change-t-il le régime ou le code d’activité à l’administration fiscale, et faut-il le signaler au client ?', why: 'Le modèle ne traite que le droit des sociétés.' },
    ],
    REDUCTION: [
      { id: 'o-minimum', question: `Capital minimum d’une SARL ${inC} : l’art. 311 fixe 1 000 000 FCFA « sauf dispositions nationales contraires ». Quelle règle s’applique aujourd’hui ?`, why: 'Un capital plus bas est seulement signalé à l’équipe.' },
      { id: 'o-jal', question: `Quels journaux d’annonces légales sont habilités ${inC}, et le greffe délivre-t-il un certificat de non-opposition ?`, why: 'Le modèle demande une preuve d’absence d’opposition.' },
      { id: 'o-remboursement', question: 'Argent rendu aux associés : un impôt ou une retenue est-il dû sur ce remboursement ?', why: 'Le modèle ne prévoit aucune retenue.' },
    ],
    CLOTURE: [
      { id: 'o-majorite-cloture', question: 'Décision de clôture d’une SARL : l’art. 217 ne fixe pas la majorité ; le modèle exige au moins 51 % du capital (au-dessus de la majorité en capital de l’art. 235). Confirmes-tu cette règle ?', why: 'Chaque résolution de clôture cite cette majorité.' },
      { id: 'o-radiation', question: `Pièces demandées par le greffe pour la radiation ${inC} (formulaire, attestation fiscale, caisse sociale…) ?`, why: 'La liste montrée au client ne cite que les actes du modèle.' },
      { id: 'o-boni', question: `L’argent partagé en fin de liquidation (surplus) est-il imposé ${inC} (retenue, déclaration) ?`, why: 'Le modèle ne prévoit aucune retenue.' },
    ],
    DISSOLUTION: [
      { id: 'o-gerant', question: 'Le modèle met fin aux fonctions du gérant dès la nomination du liquidateur ; l’AUSCGIE ne le dit expressément que pour la liquidation ordonnée en justice (art. 224). Faut-il garder cette phrase ?', why: 'Le gérant remet alors tout au liquidateur.' },
      { id: 'o-cessation', question: `Déclarations de cessation d’activité ${inC} (impôts, caisse sociale, autres) : lesquelles, dans quel délai, à signaler au client ?`, why: 'Le modèle ne traite que le droit des sociétés.' },
      { id: 'o-simultane', question: 'Le greffe accepte-t-il une dissolution et une clôture de liquidation le même jour quand il n’y a ni dette ni bien, et sur quelles pièces ?', why: 'Aujourd’hui la clôture suit dans un second temps.' },
    ],
  };
  // Fermeture et clôture : aucun statut n'est modifié, la question sur la forme des statuts modifiés ne se pose pas.
  return [...(specific[type] ?? []), ...(type === 'DISSOLUTION' || type === 'CLOTURE' ? common.filter(o => o.id !== 'o-forme') : common)];
}

export function checklistFor(country: string, type: ChangeType): Checklist {
  // Outside OHADA: the national rule read for that country, never the AUSCGIE points.
  if (!NATIONAL_LAW[country.toUpperCase()]) { const g = globalNameChecklist(country); return { version: CHECKLIST_VERSION, points: type === 'NOM' ? g.points : [], opinions: type === 'NOM' ? g.opinions : [] }; }
  return { version: CHECKLIST_VERSION, points: [...(POINTS[type] ?? []), ...(type === 'DISSOLUTION' ? COMMON.filter(p => p.id !== 'c-forme') : type === 'CLOTURE' ? COMMON.filter(p => p.id !== 'c-forme' && p.id !== 'c-rccm') : COMMON)], opinions: opinionsFor(country, type) };
}

export const OPINION_MAX = 400;
export const COMMENT_MAX = 1500;
export type ChecklistAnswer = { version: string; checked: string[]; opinions: Record<string, string> };
/** Validation : tous les points cochés et un avis écrit (3 caractères au moins) pour chaque question. */
export function checklistAnswer(country: string, type: ChangeType, input: unknown, approving: boolean): { error: string } | { value: ChecklistAnswer } {
  const list = checklistFor(country, type);
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const raw = Array.isArray(o['checked']) ? (o['checked'] as unknown[]).map(String) : [];
  const checked = list.points.map(p => p.id).filter(id => raw.includes(id));
  const given = (o['opinions'] && typeof o['opinions'] === 'object' ? o['opinions'] : {}) as Record<string, unknown>;
  const opinions: Record<string, string> = {};
  for (const q of list.opinions) { const t = String(given[q.id] ?? '').replace(/\s+/g, ' ').trim(); if (t) opinions[q.id] = t.slice(0, OPINION_MAX); }
  if (approving) {
    const missing = list.points.length - checked.length;
    if (missing) return { error: `Coche les ${missing} point${missing > 1 ? 's' : ''} encore à vérifier avant de valider.` };
    const unanswered = list.opinions.filter(q => (opinions[q.id] ?? '').length < 3).length;
    if (unanswered) return { error: `Donne ton avis sur ${unanswered === 1 ? 'la question restante' : `les ${unanswered} questions restantes`} avant de valider.` };
  }
  return { value: { version: list.version, checked, opinions } };
}
