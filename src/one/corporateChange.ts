// Lot C1 (F15) : modifications d'entreprise. Règles pures partagées (navigateur + serveur).
// Types ouverts : transfert de siège (à l'intérieur du pays), changement de gérant, augmentation de capital, vente de parts
// changement de nom, changement d'activité, réduction de capital, fermeture (dissolution anticipée) puis fin de la fermeture
// (clôture de la liquidation et radiation), pour les SARL / SARLU de Côte d'Ivoire.
// Les actes en projet sont produits automatiquement (corporateActs.ts) une fois les honoraires payés.
// Prix : honoraires Sankofa (liste serveur PAYABLE.MODIFICATION) + frais du tribunal de commerce repris
// de l'ordre de recette officiel, jamais estimés ni inventés. Aucun statut officiel n'est simulé :
// la fiche n'est mise à jour qu'après la preuve officielle vérifiée par l'équipe.
import { PAYABLE } from './payments';
import { isDate } from './amendments';
import { countryLabel, findCountry } from './countrySearch';
import { NATIONAL_LAW, autoActsCountry } from './nationalLaw';
import { globalChangeTypes, isGlobalChangeCountry, registryName } from './corporateGlobal';

export const CHANGE_TYPES = ['SIEGE', 'GERANT', 'CAPITAL', 'CESSION', 'NOM', 'ACTIVITE', 'REDUCTION', 'DISSOLUTION', 'CLOTURE'] as const;
export type ChangeType = typeof CHANGE_TYPES[number];
export const CHANGE_LABEL: Record<ChangeType, string> = {
  SIEGE: 'Changer l’adresse du siège', GERANT: 'Changer de gérant', CAPITAL: 'Augmenter le capital', CESSION: 'Vendre des parts',
  NOM: 'Changer le nom', ACTIVITE: 'Changer d’activité', REDUCTION: 'Réduire le capital', DISSOLUTION: 'Fermer l’entreprise', CLOTURE: 'Terminer la fermeture',
};
/** Types ouverts aujourd'hui (les autres suivent, un par un, dans l'ordre du plan). */
export const OPEN_TYPES: readonly ChangeType[] = ['SIEGE', 'GERANT', 'CAPITAL', 'CESSION', 'NOM', 'ACTIVITE', 'REDUCTION', 'DISSOLUTION', 'CLOTURE'];
export const SEAT_FORMS = ['SARL', 'SARLU'] as const;
/** Changes whose questions and acts carry amounts in FCFA (AUSCGIE thresholds expressed in FCFA). */
export const MONEY_TYPES: readonly ChangeType[] = ['CAPITAL', 'CESSION', 'REDUCTION', 'DISSOLUTION', 'CLOTURE'];
/** Owner rule (20 nov. 2026): changes work in every OHADA state as in Côte d'Ivoire (AUSCGIE + national references).
 * Outside the FCFA zone (Guinée, Comores, RD Congo) the amount-based changes stay with an expert until the national
 * currency equivalents of the AUSCGIE thresholds are verified; non-OHADA states follow their own company law later. */
export function openTypesFor(country: string): readonly ChangeType[] {
  const k = country.toUpperCase();
  // Outside OHADA: only the changes whose national rule was read (corporateGlobal.ts), never an OHADA act.
  if (!autoActsCountry(k)) return globalChangeTypes(k);
  return NATIONAL_LAW[k]?.currency === 'FCFA' ? OPEN_TYPES : OPEN_TYPES.filter(t => !MONEY_TYPES.includes(t));
}
export const changeCountryName = (country: string) => NATIONAL_LAW[country.toUpperCase()]?.name ?? findCountry(country)?.names.fr ?? country;
/** OHADA states file with the commercial court (RCCM); other states with their national companies registry. */
const ohadaFiling = (country?: string) => !country || autoActsCountry(country);
/** Clé de la règle versionnée (Lot B) qui fixe l'organe, le quorum et la majorité ; aucun seuil n'est écrit ici. */
export const RULE_KEY: Partial<Record<ChangeType, string>> = { SIEGE: 'ci.sarl.transfert_siege', GERANT: 'ci.sarl.changement_gerant', CAPITAL: 'ci.sarl.augmentation_capital', CESSION: 'ci.sarl.cession_parts', NOM: 'ci.sarl.changement_denomination', ACTIVITE: 'ci.sarl.changement_objet', REDUCTION: 'ci.sarl.reduction_capital', DISSOLUTION: 'ci.sarl.dissolution_anticipee', CLOTURE: 'ci.sarl.cloture_liquidation' };

export const MODIFICATION_FEE = PAYABLE.MODIFICATION.amount;
export const VAT_RATE_FEES = 0;

export const STATUSES = ['SUBMITTED', 'QUOTED', 'ACTS_DRAFTED', 'SIGNED', 'FILED', 'APPLIED', 'CANCELLED', 'REJECTED'] as const;
export type ChangeStatus = typeof STATUSES[number];
export const STATUS_LABEL: Record<ChangeStatus, string> = {
  SUBMITTED: 'Demande reçue', QUOTED: 'Devis prêt', ACTS_DRAFTED: 'Actes en projet', SIGNED: 'Décision signée',
  FILED: 'Déposé au tribunal', APPLIED: 'Fiche mise à jour', CANCELLED: 'Annulée', REJECTED: 'Refusée',
};
/** Même table que le garde-fou de la base (corporate_change_requests_guard). */
export const TRANSITIONS: Record<ChangeStatus, readonly ChangeStatus[]> = {
  SUBMITTED: ['QUOTED', 'CANCELLED', 'REJECTED'], QUOTED: ['ACTS_DRAFTED', 'SIGNED', 'CANCELLED', 'REJECTED'],
  ACTS_DRAFTED: ['SIGNED', 'CANCELLED', 'REJECTED'], SIGNED: ['FILED', 'REJECTED'], FILED: ['APPLIED', 'REJECTED'],
  APPLIED: [], CANCELLED: [], REJECTED: [],
};
export const canMove = (from: ChangeStatus, to: ChangeStatus) => TRANSITIONS[from].includes(to);
export const isOpen = (s: ChangeStatus) => TRANSITIONS[s].length > 0;
export const PAYABLE_STATUSES: readonly ChangeStatus[] = ['QUOTED', 'ACTS_DRAFTED', 'SIGNED'];

export type Diagnostic = { ok: true } | { ok: false; reason: string };
/** Diagnostic : qui peut demander quoi, où. Hors champ = renvoi vers un expert, jamais un acte transposé. */
export function diagnose(type: string, business: { country: string; legalForm: string }, answers: { sameCountry?: unknown }): Diagnostic {
  if (!CHANGE_TYPES.includes(type as ChangeType)) return { ok: false, reason: 'Type de modification inconnu.' };
  if (!OPEN_TYPES.includes(type as ChangeType)) return { ok: false, reason: 'Cette modification arrive bientôt. En attendant, prends rendez-vous avec un expert.' };
  if (!autoActsCountry(business.country) && !isGlobalChangeCountry(business.country)) return { ok: false, reason: 'Dans ton pays, les modifications suivent la loi nationale des sociétés : pour l’instant, prends rendez-vous avec un expert de ton pays.' };
  if (!autoActsCountry(business.country) && !openTypesFor(business.country).includes(type as ChangeType)) return { ok: false, reason: 'Dans ton pays, cette modification n’est pas encore préparée selon la loi nationale des sociétés : prends rendez-vous avec un expert de ton pays.' };
  if (!openTypesFor(business.country).includes(type as ChangeType)) return { ok: false, reason: 'Dans ton pays, cette modification touche des montants à convertir dans la monnaie nationale : prends rendez-vous avec un expert.' };
  if (!(SEAT_FORMS as readonly string[]).includes(business.legalForm)) return { ok: false, reason: 'Pour l’instant, seules les SARL et SARLU sont ouvertes. Prends rendez-vous avec un expert.' };
  if (type === 'SIEGE' && answers.sameCountry !== true) return { ok: false, reason: 'Un siège qui part dans un autre pays demande un expert : ce n’est pas un simple changement d’adresse.' };
  return { ok: true };
}

export type SeatAnswers = { sameCountry: true; rccm: string; currentAddress: string; newAddress: string; newCity: string; effectiveDate: string; premises: 'LEASE' | 'DOMICILIATION' | 'OWNED' };
export const PREMISES_LABEL: Record<SeatAnswers['premises'], string> = { LEASE: 'Je loue (bail)', DOMICILIATION: 'Domiciliation', OWNED: 'Le local m’appartient' };
const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max + 1);

/** Questions utiles du transfert de siège : erreur lisible, ou réponses nettoyées. */
export function seatAnswers(input: Record<string, unknown>, today: string): { error: string } | { value: SeatAnswers } {
  if (input['sameCountry'] !== true) return { error: 'Le nouveau siège doit rester dans le même pays.' };
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro d’immatriculation (RCCM dans les pays OHADA) : écris-le comme sur ton extrait ou ton certificat.' };
  const currentAddress = clean(input['currentAddress'], 300), newAddress = clean(input['newAddress'], 300), newCity = clean(input['newCity'], 80);
  if (currentAddress.length < 5 || currentAddress.length > 300) return { error: 'Adresse actuelle : écris le quartier, la rue ou le lot.' };
  if (newAddress.length < 5 || newAddress.length > 300) return { error: 'Nouvelle adresse : écris le quartier, la rue ou le lot.' };
  if (newCity.length < 2 || newCity.length > 80) return { error: 'Nouvelle ville : champ obligatoire.' };
  if (newAddress.toLowerCase() === currentAddress.toLowerCase()) return { error: 'La nouvelle adresse doit être différente de l’adresse actuelle.' };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date d’effet : date invalide.' };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date d’effet : choisis une date dans l’année (avant ou après aujourd’hui).' };
  const premises = String(input['premises'] ?? '');
  if (!(premises in PREMISES_LABEL)) return { error: 'Dis-nous comment tu occupes le nouveau local.' };
  return { value: { sameCountry: true, rccm, currentAddress, newAddress, newCity, effectiveDate, premises: premises as SeatAnswers['premises'] } };
}

/** Pièces demandées pour le dépôt (sans seuil ni organe : ceux-là viennent de la règle publiée). */
export const SEAT_DOCUMENTS = ['Décision signée des associés (procès-verbal)', 'Statuts mis à jour', 'Justificatif du nouveau local (bail, domiciliation ou titre)', 'Extrait RCCM actuel'] as const;
/** Hors OHADA : décision de l'organe désigné par la loi nationale (conseil ou gérance), formulaire du registre. */
export const NATIONAL_SEAT_DOCUMENTS = ['Décision signée des dirigeants (conseil ou gérance)', 'Justificatif du nouveau local (bail, domiciliation ou titre)', 'Formulaire du registre pour le changement de siège (l’équipe le prépare)', 'Certificat d’immatriculation actuel'] as const;

export type QuoteLine = { label: string; amount: number | null; payTo: 'SANKOFA' | 'TRIBUNAL' };
/** Devis séparé : les honoraires Sankofa et les frais du tribunal ne sont jamais additionnés en un seul paiement. */
export function quote(c: { sankofaFee: number; registryFee: number | null; country?: string }): { lines: QuoteLine[]; sankofaTotal: number; registryPending: boolean } {
  const vat = Math.round(c.sankofaFee * VAT_RATE_FEES);
  return {
    lines: [
      { label: 'Honoraires Sankofa (modification)', amount: c.sankofaFee, payTo: 'SANKOFA' },
      { label: 'TVA sur les honoraires (0 %)', amount: vat, payTo: 'SANKOFA' },
      { label: ohadaFiling(c.country) ? 'Frais du tribunal de commerce (ordre de recette)' : 'Frais officiels du registre des sociétés (reçu officiel)', amount: c.registryFee, payTo: 'TRIBUNAL' },
    ],
    sankofaTotal: c.sankofaFee + vat,
    registryPending: c.registryFee === null,
  };
}

/** Changements écrits sur la fiche une fois la preuve vérifiée. */
export function seatEvents(a: SeatAnswers, beforeSeat: string | null) {
  return [{ field: 'seat', before: beforeSeat ?? a.currentAddress, after: `${a.newAddress}, ${a.newCity}`, effectiveDate: a.effectiveDate }];
}

/** Prochaine étape, en mots simples, pour le dirigeant. */
export function nextStep(c: { status: ChangeStatus; paid: boolean; registryFee: number | null; decisionDocumentId: string | null; type?: ChangeType; actsReady?: boolean; templateValidated?: boolean; country?: string }): string {
  if (!ohadaFiling(c.country)) {
    const reg = registryName(c.country!);
    if (c.status === 'SUBMITTED') return `L’équipe prépare ton devis avec les frais officiels du registre (${reg}).`;
    if (c.status === 'SIGNED') return c.paid ? `L’équipe dépose ton dossier au registre (${reg}).` : 'Paie les honoraires Sankofa pour lancer le dépôt.';
    if (c.status === 'FILED') return 'Dès que le registre délivre le nouveau certificat, mets-le dans tes documents : l’équipe le vérifie.';
  }
  switch (c.status) {
    case 'SUBMITTED': return 'L’équipe prépare ton devis avec les frais officiels du tribunal.';
    case 'QUOTED':
      if (!c.paid) return 'Paie les honoraires Sankofa : tes actes se préparent tout de suite après.';
      if (c.templateValidated === false) return 'Tes actes seront prêts dès qu’un juriste de Legalis Africa aura validé ce modèle pour ton pays.';
      return 'Tes actes se préparent. Recharge la page dans un instant.';
    case 'ACTS_DRAFTED':
      if (!c.paid) return 'Paie les honoraires Sankofa, puis joins la décision signée.';
      return 'Tes actes sont prêts dans tes documents. Complète-les, fais-les signer, puis joins la décision signée.';
    case 'SIGNED': return c.paid ? 'L’équipe dépose ton dossier au tribunal de commerce.' : 'Paie les honoraires Sankofa pour lancer le dépôt.';
    case 'FILED': return c.type === 'CLOTURE' ? 'Dès que le tribunal rend le certificat de radiation, mets-le dans tes documents : l’équipe le vérifie.' : 'Dès que le tribunal rend le nouvel extrait RCCM, mets-le dans tes documents : l’équipe le vérifie.';
    case 'APPLIED': return c.type === 'GERANT' ? 'C’est fait : le changement de gérant est inscrit dans l’historique de ton entreprise.'
      : c.type === 'CAPITAL' || c.type === 'REDUCTION' ? 'C’est fait : le nouveau capital est inscrit dans l’historique de ton entreprise.'
      : c.type === 'CESSION' ? 'C’est fait : la vente des parts est inscrite dans l’historique de ton entreprise.'
      : c.type === 'ACTIVITE' ? 'C’est fait : ta fiche porte la nouvelle activité.'
      : c.type === 'CLOTURE' ? 'C’est fait : la radiation est inscrite, ton entreprise est fermée. Garde tes documents dans ton coffre.'
      : c.type === 'DISSOLUTION' ? 'C’est fait : la fermeture est inscrite dans l’historique de ton entreprise. Il reste la fin des opérations et la radiation du RCCM : l’équipe t’accompagne.'
      : c.type === 'NOM' ? 'C’est fait : ta fiche porte le nouveau nom. Mets-le sur tes factures, ton papier et ton enseigne.' : 'C’est fait : ta fiche porte la nouvelle adresse.';
    case 'CANCELLED': return 'Demande annulée.';
    case 'REJECTED': return 'Demande refusée par l’équipe.';
  }
}

// ---------- Changement de gérant (SARL / SARLU, Côte d'Ivoire) ----------
// Le gérant d'une SARL est une personne physique, associée ou non. L'organe, le quorum et la majorité de la décision
// viennent de la règle publiée « ci.sarl.changement_gerant » (Lot B) : aucun seuil n'est écrit ici.
export const MANAGER_MODES = { REPLACE: 'Remplacer le gérant', ADD: 'Ajouter un co-gérant' } as const;
export type ManagerMode = keyof typeof MANAGER_MODES;
export const DEPARTURE_LABEL = { RESIGNATION: 'Il démissionne', REVOCATION: 'Les associés le révoquent', END_OF_TERM: 'Son mandat se termine' } as const;
export type Departure = keyof typeof DEPARTURE_LABEL;
export const ID_TYPES = { CNI: 'Carte nationale d’identité', PASSPORT: 'Passeport' } as const;
export type IdType = keyof typeof ID_TYPES;
export const STATUTES_LABEL = { YES: 'Oui', NO: 'Non', UNKNOWN: 'Je ne sais pas' } as const;
export type InStatutes = keyof typeof STATUTES_LABEL;
/** Révocation : prévenir sans conseiller. Une révocation sans juste motif peut donner droit à des dommages et intérêts (AUSCGIE). */
export const REVOCATION_WARNING = 'Révocation : parle d’abord à un expert. Sans juste motif, l’ancien gérant peut demander des dommages et intérêts.';

export type NewManager = { firstName: string; lastName: string; birthDate: string; birthPlace: string; nationality: string; address: string; idType: IdType; idNumber: string; isAssociate: boolean };
export type ManagerAnswers = { rccm: string; mode: ManagerMode; outgoingName: string | null; departure: Departure | null; manager: NewManager; inStatutes: InStatutes; effectiveDate: string };

const NAME = /^[\p{L}][\p{L}' .-]{0,79}$/u;
const years = (from: string, to: string) => {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = to.split('-').map(Number) as [number, number, number];
  return ty - fy - (tm < fm || (tm === fm && td < fd) ? 1 : 0);
};
export const managerName = (m: Pick<NewManager, 'firstName' | 'lastName'>) => `${m.firstName} ${m.lastName.toUpperCase()}`;

/** Questions utiles du changement de gérant : erreur lisible, ou réponses nettoyées. */
export function managerAnswers(input: Record<string, unknown>, today: string): { error: string } | { value: ManagerAnswers } {
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro d’immatriculation (RCCM dans les pays OHADA) : écris-le comme sur ton extrait ou ton certificat.' };
  const mode = String(input['mode'] ?? '');
  if (!(mode in MANAGER_MODES)) return { error: 'Dis-nous si tu remplaces le gérant ou si tu ajoutes un co-gérant.' };
  let outgoingName: string | null = null, departure: Departure | null = null;
  if (mode === 'REPLACE') {
    outgoingName = clean(input['outgoingName'], 120);
    if (outgoingName.length < 3 || outgoingName.length > 120) return { error: 'Gérant qui part : écris son prénom et son nom.' };
    const d = String(input['departure'] ?? '');
    if (!(d in DEPARTURE_LABEL)) return { error: 'Dis-nous pourquoi le gérant part.' };
    departure = d as Departure;
  }
  const firstName = clean(input['firstName'], 80), lastName = clean(input['lastName'], 80);
  if (!NAME.test(firstName)) return { error: 'Prénom du nouveau gérant : champ obligatoire, en lettres.' };
  if (!NAME.test(lastName)) return { error: 'Nom du nouveau gérant : champ obligatoire, en lettres.' };
  if (outgoingName && outgoingName.toLowerCase() === `${firstName} ${lastName}`.toLowerCase()) return { error: 'Le nouveau gérant doit être une autre personne que celui qui part.' };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date d’effet : date invalide.' };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date d’effet : choisis une date dans l’année (avant ou après aujourd’hui).' };
  const birthDate = String(input['birthDate'] ?? '');
  if (!isDate(birthDate) || birthDate > today) return { error: 'Date de naissance du nouveau gérant : date invalide.' };
  const age = years(birthDate, effectiveDate);
  if (age < 18) return { error: 'Le nouveau gérant doit être majeur (18 ans) à la date d’effet.' };
  if (age > 110) return { error: 'Date de naissance du nouveau gérant : vérifie l’année.' };
  const birthPlace = clean(input['birthPlace'], 80);
  if (birthPlace.length < 2 || birthPlace.length > 80) return { error: 'Lieu de naissance du nouveau gérant : champ obligatoire.' };
  const nationality = String(input['nationality'] ?? '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(nationality) || !findCountry(nationality)) return { error: 'Nationalité du nouveau gérant : choisis un pays.' };
  const address = clean(input['address'], 300);
  if (address.length < 5 || address.length > 300) return { error: 'Adresse du nouveau gérant : écris la ville et le quartier.' };
  const idType = String(input['idType'] ?? '');
  if (!(idType in ID_TYPES)) return { error: 'Pièce d’identité du nouveau gérant : choisis la carte d’identité ou le passeport.' };
  const idNumber = clean(input['idNumber'], 30).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 /-]{3,29}$/.test(idNumber)) return { error: 'Numéro de la pièce d’identité : écris-le comme sur la pièce.' };
  if (typeof input['isAssociate'] !== 'boolean') return { error: 'Dis-nous si le nouveau gérant est déjà associé.' };
  const inStatutes = String(input['inStatutes'] ?? '');
  if (!(inStatutes in STATUTES_LABEL)) return { error: 'Dis-nous si le gérant est nommé dans les statuts.' };
  return { value: { rccm, mode: mode as ManagerMode, outgoingName, departure, inStatutes: inStatutes as InStatutes, effectiveDate,
    manager: { firstName, lastName, birthDate, birthPlace, nationality, address, idType: idType as IdType, idNumber, isAssociate: input['isAssociate'] as boolean } } };
}

/** Pièces demandées pour le dépôt d'un changement de gérant, selon les réponses. */
export function managerDocuments(a: Pick<ManagerAnswers, 'departure' | 'inStatutes'>, country?: string): string[] {
  if (!ohadaFiling(country)) return [
    'Décision signée des associés nommant le nouveau dirigeant',
    ...(a.departure === 'RESIGNATION' ? ['Lettre de démission de l’ancien dirigeant'] : []),
    'Pièce d’identité du nouveau dirigeant',
    'Accord signé du nouveau dirigeant et attestation qu’il n’est frappé d’aucune interdiction',
    'Formulaire du registre pour le changement de dirigeant (l’équipe le prépare)',
    'Certificat d’immatriculation actuel',
  ];
  return [
    'Décision signée des associés (procès-verbal) nommant le nouveau gérant',
    ...(a.departure === 'RESIGNATION' ? ['Lettre de démission de l’ancien gérant'] : []),
    'Pièce d’identité du nouveau gérant',
    'Acceptation des fonctions signée par le nouveau gérant',
    'Extrait de casier judiciaire du nouveau gérant, ou déclaration sur l’honneur en attendant',
    ...(a.inStatutes === 'NO' ? [] : ['Statuts mis à jour (si le gérant y est nommé)']),
    'Extrait RCCM actuel',
  ];
}

/** Changements écrits dans l'historique une fois la preuve vérifiée. */
export function managerEvents(a: ManagerAnswers) {
  const after = managerName(a.manager);
  return a.mode === 'REPLACE'
    ? [{ field: 'manager', before: a.outgoingName, after, effectiveDate: a.effectiveDate }]
    : [{ field: 'co_manager', before: null, after, effectiveDate: a.effectiveDate }];
}

// ---------- Augmentation de capital (SARL / SARLU) ----------
// AUSCGIE révisé : parts de 5 000 FCFA au moins (art. 311) ; apports en numéraire libérés de moitié au moins à la souscription,
// le reste dans les deux ans (art. 361-1), fonds déposés en banque, microfinance agréée ou chez un notaire (art. 361) ;
// apports en nature libérés en entier (art. 311-1), commissaire aux apports au-delà de 5 000 000 FCFA (art. 363) ;
// incorporation de réserves, bénéfices ou primes (art. 360), ici par hausse de la valeur de chaque part.
export const CAPITAL_MODES = { CASH: 'De l’argent apporté', IN_KIND: 'Un bien apporté (matériel, local, fonds…)', RESERVES: 'Les réserves ou bénéfices de l’entreprise' } as const;
export type CapitalMode = keyof typeof CAPITAL_MODES;
export const RESERVE_SOURCES = { RESERVES: 'Réserves', BENEFICES: 'Bénéfices', PRIMES: 'Primes d’émission ou d’apport' } as const;
export type ReserveSource = keyof typeof RESERVE_SOURCES;
export const MIN_NOMINAL = 5_000;
export const IN_KIND_AUDITOR_THRESHOLD = 5_000_000;
export const MAX_SUBSCRIBERS = 20;
export type Subscriber = { name: string; isAssociate: boolean; parts: number; contribution: string | null };
export type CapitalAnswers = {
  rccm: string; mode: CapitalMode; currentCapital: number; currentParts: number; amount: number;
  subscribers: Subscriber[]; paidPercent: number | null; depositary: string | null; commissaire: string | null; reserveSource: ReserveSource | null; effectiveDate: string;
};
/** Montant lisible avec espaces normales (identique dans le PDF, le Word et l'écran). */
export const fcfa = (n: number) => `${String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
const int = (v: unknown) => { const t = String(v ?? '').replace(/[\s.\u202f\u00a0]/g, ''); return /^\d{1,13}$/.test(t) ? Number(t) : NaN; };
/** Chiffres dérivés : valeur d'une part, parts nouvelles ou nouvelle valeur, nouveau capital. */
export function capitalFigures(a: Pick<CapitalAnswers, 'mode' | 'currentCapital' | 'currentParts' | 'amount'>) {
  const nominal = a.currentCapital / a.currentParts;
  const newCapital = a.currentCapital + a.amount;
  return a.mode === 'RESERVES'
    ? { nominal, newCapital, newParts: 0, totalParts: a.currentParts, newNominal: newCapital / a.currentParts }
    : { nominal, newCapital, newParts: a.amount / nominal, totalParts: a.currentParts + a.amount / nominal, newNominal: nominal };
}
/** Numéros des parts nouvelles de chaque souscripteur, à la suite des parts existantes. */
export function partRanges(a: Pick<CapitalAnswers, 'currentParts' | 'subscribers'>): { name: string; from: number; to: number }[] {
  let next = a.currentParts + 1;
  return a.subscribers.map(s => { const r = { name: s.name, from: next, to: next + s.parts - 1 }; next += s.parts; return r; });
}

/** Questions utiles de l'augmentation de capital. step = étape de l'écran où corriger (1 à 3). */
export function capitalAnswers(input: Record<string, unknown>, today: string): { error: string; step: number } | { value: CapitalAnswers } {
  const mode = String(input['mode'] ?? '');
  if (!(mode in CAPITAL_MODES)) return { error: 'Dis-nous ce qui est apporté pour augmenter le capital.', step: 0 };
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345 en Côte d’Ivoire).', step: 1 };
  const currentCapital = int(input['currentCapital']), currentParts = int(input['currentParts']);
  if (!Number.isSafeInteger(currentCapital) || currentCapital < MIN_NOMINAL || currentCapital > 1e12) return { error: 'Capital actuel : écris le montant en FCFA, comme dans tes statuts.', step: 1 };
  if (!Number.isSafeInteger(currentParts) || currentParts < 1 || currentParts > 1e8) return { error: 'Nombre de parts actuel : écris le nombre écrit dans tes statuts.', step: 1 };
  if (currentCapital % currentParts !== 0) return { error: 'Le capital divisé par le nombre de parts doit donner un montant rond : vérifie tes statuts.', step: 1 };
  if (currentCapital / currentParts < MIN_NOMINAL) return { error: `Une part doit valoir au moins ${fcfa(MIN_NOMINAL)} (AUSCGIE art. 311) : vérifie tes statuts ou parle à un expert.`, step: 1 };
  const amount = int(input['amount']);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1e12) return { error: 'Montant de l’augmentation : écris un montant en FCFA.', step: 2 };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date de la décision : date invalide.', step: 2 };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date de la décision : choisis une date dans l’année (avant ou après aujourd’hui).', step: 2 };
  const nominal = currentCapital / currentParts;
  const base = { rccm, mode: mode as CapitalMode, currentCapital, currentParts, amount, effectiveDate };
  if (mode === 'RESERVES') {
    if ((currentCapital + amount) % currentParts !== 0) return { error: `Le nouveau capital doit se partager en ${currentParts} parts égales : choisis un multiple de ${fcfa(currentParts)}.`, step: 2 };
    const src = String(input['reserveSource'] ?? '');
    if (!(src in RESERVE_SOURCES)) return { error: 'Dis-nous d’où vient l’argent : réserves, bénéfices ou primes.', step: 3 };
    return { value: { ...base, subscribers: [], paidPercent: null, depositary: null, commissaire: null, reserveSource: src as ReserveSource } };
  }
  if (amount % nominal !== 0) return { error: `Le montant doit être un multiple de la valeur d’une part (${fcfa(nominal)}).`, step: 2 };
  const newParts = amount / nominal;
  const raw = Array.isArray(input['subscribers']) ? input['subscribers'] as unknown[] : [];
  if (!raw.length) return { error: 'Ajoute au moins une personne qui apporte.', step: 3 };
  if (raw.length > MAX_SUBSCRIBERS) return { error: `${MAX_SUBSCRIBERS} personnes au plus par demande.`, step: 3 };
  const subscribers: Subscriber[] = [];
  for (const [i, r] of raw.entries()) {
    const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    const name = clean(o['name'], 120), parts = int(o['parts']);
    if (name.length < 3 || name.length > 120) return { error: `Personne ${i + 1} : écris son prénom et son nom (ou le nom de la société).`, step: 3 };
    if (!Number.isSafeInteger(parts) || parts < 1) return { error: `Personne ${i + 1} : écris le nombre de parts qu’elle prend.`, step: 3 };
    if (typeof o['isAssociate'] !== 'boolean') return { error: `Personne ${i + 1} : dis-nous si elle est déjà associée.`, step: 3 };
    let contribution: string | null = null;
    if (mode === 'IN_KIND') {
      contribution = clean(o['contribution'], 300);
      if (contribution.length < 5 || contribution.length > 300) return { error: `Personne ${i + 1} : décris le bien apporté.`, step: 3 };
    }
    if (subscribers.some(s => s.name.toLowerCase() === name.toLowerCase())) return { error: `${name} est écrit deux fois.`, step: 3 };
    subscribers.push({ name, isAssociate: o['isAssociate'] as boolean, parts, contribution });
  }
  const sum = subscribers.reduce((t, s) => t + s.parts, 0);
  if (sum !== newParts) return { error: `Les parts prises (${sum}) doivent faire exactement les ${newParts} parts nouvelles.`, step: 3 };
  if (mode === 'CASH') {
    const paidPercent = int(input['paidPercent']);
    if (!Number.isSafeInteger(paidPercent) || paidPercent < 50 || paidPercent > 100) return { error: 'Versé tout de suite : au moins 50 % de chaque part (AUSCGIE art. 361-1), au plus 100 %.', step: 3 };
    const depositary = clean(input['depositary'], 120);
    if (depositary.length < 3 || depositary.length > 120) return { error: 'Où l’argent est-il déposé ? Écris le nom de la banque, de la microfinance ou du notaire.', step: 3 };
    return { value: { ...base, subscribers, paidPercent, depositary, commissaire: null, reserveSource: null } };
  }
  let commissaire: string | null = null;
  if (amount > IN_KIND_AUDITOR_THRESHOLD) {
    commissaire = clean(input['commissaire'], 120);
    if (commissaire.length < 3 || commissaire.length > 120) return { error: `Au-delà de ${fcfa(IN_KIND_AUDITOR_THRESHOLD)} d’apports en nature, un commissaire aux apports est obligatoire (AUSCGIE art. 363) : écris son nom.`, step: 3 };
  }
  return { value: { ...base, subscribers, paidPercent: 100, depositary: null, commissaire, reserveSource: null } };
}

export function capitalDocuments(a: Pick<CapitalAnswers, 'mode' | 'amount' | 'subscribers'> | null): string[] {
  const mode = a?.mode ?? 'CASH';
  return [
    'Décision signée des associés (procès-verbal) augmentant le capital',
    'Statuts mis à jour',
    ...(mode === 'CASH' ? ['Bulletins de souscription signés', 'Certificat du dépôt des fonds (banque, microfinance ou notaire)', 'Déclaration notariée de souscription et de versement (AUSCGIE art. 264)', 'Liste des souscripteurs et des versements signée par le gérant'] : []),
    ...(mode === 'IN_KIND' ? ['Description et évaluation des biens apportés, signée', ...(a && a.amount > IN_KIND_AUDITOR_THRESHOLD ? ['Rapport du commissaire aux apports'] : [])] : []),
    ...(mode === 'RESERVES' ? ['Derniers comptes approuvés montrant les sommes incorporées'] : []),
    ...(a?.subscribers.some(s => !s.isAssociate) ? ['Pièce d’identité de chaque nouvel associé'] : []),
    'Extrait RCCM actuel',
  ];
}
export function capitalEvents(a: CapitalAnswers) {
  return [{ field: 'capital', before: fcfa(a.currentCapital), after: fcfa(capitalFigures(a).newCapital), effectiveDate: a.effectiveDate }];
}

// ---------- Vente de parts (cession de parts sociales, SARL / SARLU) ----------
// AUSCGIE révisé : cession constatée par écrit, opposable à la société après signification, acceptation dans un acte
// authentique ou dépôt d'un original au siège contre attestation du gérant, et aux tiers après modification des statuts
// et publicité au RCCM (art. 317) ; entre associés et entre conjoints, ascendants et descendants : libre sauf clause des
// statuts (art. 318) ; à un tiers : sauf clause des statuts, accord de la majorité des associés non cédants représentant les
// trois quarts des parts, déduction faite des parts du cédant, après notification du projet ; silence de 3 mois = accord (art. 319).
export const BUYER_KIND = { ASSOCIATE: 'Un autre associé', FAMILY: 'Son conjoint, un ascendant (père, mère, grand-parent) ou un descendant (enfant, petit-enfant)', THIRD: 'Une personne extérieure' } as const;
export type BuyerKind = keyof typeof BUYER_KIND;
export const CLAUSE_LABEL = { NONE: 'Non', YES: 'Oui', UNKNOWN: 'Je ne sais pas' } as const;
export type ClauseAnswer = keyof typeof CLAUSE_LABEL;
export const PAYMENT_TERMS = { PAID: 'Prix payé à la signature', LATER: 'Prix payé plus tard' } as const;
export type PaymentTerms = keyof typeof PAYMENT_TERMS;
export type CessionAnswers = {
  rccm: string; totalParts: number; nominal: number; sellerName: string; sellerParts: number; buyerName: string; buyerKind: BuyerKind; buyerParts: number;
  partsSold: number; price: number; paymentTerms: PaymentTerms; statutesClause: ClauseAnswer; effectiveDate: string;
};
/** L'accord des autres associés est-il exigé par la loi (à défaut de clause des statuts) ? */
export const cessionNeedsApproval = (a: Pick<CessionAnswers, 'buyerKind'>, legalForm: string) => a.buyerKind === 'THIRD' && legalForm !== 'SARLU';

export function cessionAnswers(input: Record<string, unknown>, today: string): { error: string; step: number } | { value: CessionAnswers } {
  const buyerKind = String(input['buyerKind'] ?? '');
  if (!(buyerKind in BUYER_KIND)) return { error: 'Dis-nous à qui les parts sont vendues.', step: 0 };
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345 en Côte d’Ivoire).', step: 1 };
  const totalParts = int(input['totalParts']), nominal = int(input['nominal']);
  if (!Number.isSafeInteger(totalParts) || totalParts < 1 || totalParts > 1e8) return { error: 'Nombre total de parts : écris le nombre écrit dans tes statuts.', step: 1 };
  if (!Number.isSafeInteger(nominal) || nominal < MIN_NOMINAL || nominal > 1e10) return { error: `Valeur d’une part : au moins ${fcfa(MIN_NOMINAL)} (AUSCGIE art. 311).`, step: 1 };
  const statutesClause = String(input['statutesClause'] ?? '');
  if (!(statutesClause in CLAUSE_LABEL)) return { error: 'Dis-nous si tes statuts prévoient des règles pour vendre des parts.', step: 1 };
  const sellerName = clean(input['sellerName'], 120), buyerName = clean(input['buyerName'], 120);
  if (sellerName.length < 3) return { error: 'Vendeur : écris son prénom et son nom (ou le nom de la société).', step: 2 };
  const sellerParts = int(input['sellerParts']);
  if (!Number.isSafeInteger(sellerParts) || sellerParts < 1 || sellerParts > totalParts) return { error: 'Parts du vendeur aujourd’hui : entre 1 et le nombre total de parts.', step: 2 };
  if (buyerName.length < 3) return { error: 'Acheteur : écris son prénom et son nom (ou le nom de la société).', step: 2 };
  if (buyerName.toLowerCase() === sellerName.toLowerCase()) return { error: 'L’acheteur doit être une autre personne que le vendeur.', step: 2 };
  let buyerParts = 0;
  if (buyerKind === 'ASSOCIATE') {
    buyerParts = int(input['buyerParts']);
    if (!Number.isSafeInteger(buyerParts) || buyerParts < 1 || buyerParts + sellerParts > totalParts) return { error: 'Parts de l’acheteur aujourd’hui : il est associé, il a au moins 1 part.', step: 2 };
  }
  const partsSold = int(input['partsSold']);
  if (!Number.isSafeInteger(partsSold) || partsSold < 1 || partsSold > sellerParts) return { error: 'Parts vendues : au moins 1, au plus les parts du vendeur.', step: 3 };
  const price = int(input['price']);
  if (!Number.isSafeInteger(price) || price < 1 || price > 1e12) return { error: 'Prix de vente : écris le montant en FCFA.', step: 3 };
  const paymentTerms = String(input['paymentTerms'] ?? '');
  if (!(paymentTerms in PAYMENT_TERMS)) return { error: 'Dis-nous quand le prix est payé.', step: 3 };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date de la vente : date invalide.', step: 3 };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date de la vente : choisis une date dans l’année (avant ou après aujourd’hui).', step: 3 };
  return { value: { rccm, totalParts, nominal, sellerName, sellerParts, buyerName, buyerKind: buyerKind as BuyerKind, buyerParts, partsSold, price, paymentTerms: paymentTerms as PaymentTerms, statutesClause: statutesClause as ClauseAnswer, effectiveDate } };
}
export function cessionDocuments(a: Pick<CessionAnswers, 'buyerKind'> | null, legalForm = 'SARL'): string[] {
  return [
    'Acte de cession signé par le vendeur et l’acheteur',
    ...(a && cessionNeedsApproval(a, legalForm) ? ['Accord des autres associés (procès-verbal d’agrément), ou preuve de leur silence pendant 3 mois après la notification'] : []),
    'Preuve de la signification de la cession à la société, ou attestation de dépôt de l’acte au siège',
    'Décision signée mettant à jour les statuts',
    'Statuts mis à jour',
    ...(a?.buyerKind !== 'ASSOCIATE' ? ['Pièce d’identité de l’acheteur'] : []),
    'Extrait RCCM actuel',
  ];
}
export function cessionEvents(a: CessionAnswers) {
  return [{ field: 'shares', before: `${a.sellerName} : ${a.sellerParts} parts`, after: `${a.sellerName} : ${a.sellerParts - a.partsSold} parts ; ${a.buyerName} : ${a.buyerParts + a.partsSold} parts`, effectiveDate: a.effectiveDate }];
}

// ---------- Changement de nom (dénomination sociale, SARL / SARLU) ----------
// AUSCGIE révisé : la dénomination figure dans les statuts (art. 14) ; une société ne peut prendre la dénomination d'une
// autre société déjà immatriculée au RCCM (art. 16) ; elle figure sur tous les actes et documents destinés aux tiers,
// avec la forme, le capital, le siège et le numéro RCCM (art. 17) ; elle se modifie comme les statuts (art. 18, puis 358).
export const NAME_CHECK = { YES: 'Oui, j’ai vérifié qu’il est libre', NO: 'Pas encore' } as const;
export type NameCheck = keyof typeof NAME_CHECK;
export type NameAnswers = { rccm: string; currentName: string; newName: string; acronym: string | null; nameChecked: NameCheck; effectiveDate: string };
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} &'’.,()\-+/]*$/u;
/** Deux noms identiques à la casse, aux espaces et aux accents près. */
export const sameName = (x: string, y: string) => { const n = (v: string) => v.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase(); return n(x) === n(y); };

export function nameAnswers(input: Record<string, unknown>, today: string): { error: string; step: number } | { value: NameAnswers } {
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro d’immatriculation (RCCM dans les pays OHADA) : écris-le comme sur ton extrait ou ton certificat.', step: 1 };
  const currentName = clean(input['currentName'], 120);
  if (currentName.length < 2 || currentName.length > 120) return { error: 'Nom actuel : écris-le comme sur ton extrait ou ton certificat d’immatriculation.', step: 1 };
  const newName = clean(input['newName'], 120);
  if (newName.length < 2 || newName.length > 120 || !NAME_RE.test(newName)) return { error: 'Nouveau nom : 2 à 120 caractères, lettres, chiffres, espaces et signes simples (& ’ . , - ( )).', step: 2 };
  if (sameName(newName, currentName)) return { error: 'Le nouveau nom doit être différent du nom actuel.', step: 2 };
  const rawAcronym = clean(input['acronym'], 30);
  if (rawAcronym && (rawAcronym.length < 2 || rawAcronym.length > 30 || !NAME_RE.test(rawAcronym))) return { error: 'Sigle : 2 à 30 caractères, ou laisse vide.', step: 2 };
  const nameChecked = String(input['nameChecked'] ?? '');
  if (!(nameChecked in NAME_CHECK)) return { error: 'Dis-nous si tu as vérifié que le nom est libre.', step: 2 };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date d’effet : date invalide.', step: 2 };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date d’effet : choisis une date dans l’année (avant ou après aujourd’hui).', step: 2 };
  return { value: { rccm, currentName, newName, acronym: rawAcronym || null, nameChecked: nameChecked as NameCheck, effectiveDate } };
}
export const fullName = (a: Pick<NameAnswers, 'newName' | 'acronym'>) => a.acronym ? `${a.newName} (${a.acronym})` : a.newName;
export function nameDocuments(a: Pick<NameAnswers, 'nameChecked'> | null, country?: string): string[] {
  if (!ohadaFiling(country)) return [
    'Décision signée des associés (résolution spéciale ou procès-verbal)',
    'Statuts mis à jour, si le nom y figure',
    a?.nameChecked === 'YES' ? 'Preuve que le nom est libre ou approuvé par le registre, si tu l’as' : 'Recherche ou réservation du nom au registre (l’équipe la fait si tu ne l’as pas)',
    'Certificat d’immatriculation actuel',
  ];
  return [
    'Décision signée des associés (procès-verbal)',
    'Statuts mis à jour',
    a?.nameChecked === 'YES' ? 'Preuve que le nom est libre (recherche au RCCM), si tu l’as' : 'Recherche du nom au RCCM (l’équipe la fait si tu ne l’as pas)',
    'Extrait RCCM actuel',
  ];
}
export function nameEvents(a: NameAnswers) {
  return [{ field: 'name', before: a.currentName, after: fullName(a), effectiveDate: a.effectiveDate }];
}

// ---------- Changement d'activité (objet social, SARL / SARLU) ----------
// AUSCGIE révisé : l'objet est l'activité de la société, déterminée et décrite dans les statuts (art. 19) ; il doit être
// licite (art. 20) ; une activité réglementée suit ses règles particulières (art. 21) ; il se modifie comme les statuts
// (art. 22, puis 358). L'autorisation éventuelle se joint au RCCM (AUDCG art. 47, 5°) ; aucune autorité n'est inventée ici.
export const ACTIVITY_MODES = { REPLACE: 'Remplacer l’activité', ADD: 'Ajouter une activité' } as const;
export type ActivityMode = keyof typeof ACTIVITY_MODES;
export const REGULATED_LABEL = { NO: 'Non', YES: 'Oui', UNKNOWN: 'Je ne sais pas' } as const;
export type Regulated = keyof typeof REGULATED_LABEL;
export const REGULATED_HINT = 'Par exemple : transport, santé, pharmacie, école, banque ou microfinance, assurance, sécurité, bâtiment, mines, import-export de certains produits.';
export type ActivityAnswers = { rccm: string; mode: ActivityMode; currentActivity: string; newActivity: string; regulated: Regulated; effectiveDate: string };

export function activityAnswers(input: Record<string, unknown>, today: string): { error: string; step: number } | { value: ActivityAnswers } {
  const mode = String(input['mode'] ?? '');
  if (!(mode in ACTIVITY_MODES)) return { error: 'Dis-nous si tu remplaces l’activité ou si tu en ajoutes une.', step: 0 };
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345 en Côte d’Ivoire).', step: 1 };
  const currentActivity = clean(input['currentActivity'], 600);
  if (currentActivity.length < 3 || currentActivity.length > 600) return { error: 'Activité actuelle : écris-la comme dans tes statuts.', step: 1 };
  const newActivity = clean(input['newActivity'], 600);
  if (newActivity.length < 10 || newActivity.length > 600) return { error: 'Nouvelle activité : décris-la en une ou deux phrases (10 à 600 caractères).', step: 2 };
  if (sameName(newActivity, currentActivity)) return { error: 'La nouvelle activité doit être différente de l’activité actuelle.', step: 2 };
  const regulated = String(input['regulated'] ?? '');
  if (!(regulated in REGULATED_LABEL)) return { error: 'Dis-nous si cette activité demande une autorisation.', step: 2 };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date d’effet : date invalide.', step: 2 };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date d’effet : choisis une date dans l’année (avant ou après aujourd’hui).', step: 2 };
  return { value: { rccm, mode: mode as ActivityMode, currentActivity, newActivity, regulated: regulated as Regulated, effectiveDate } };
}
/** Activité écrite sur la fiche après la preuve vérifiée (même règle que le déclencheur corporate_change_apply_activity). */
export const activityAfter = (a: Pick<ActivityAnswers, 'mode' | 'currentActivity' | 'newActivity'>) => a.mode === 'ADD' ? `${a.currentActivity} ; ${a.newActivity}` : a.newActivity;
export function activityDocuments(a: Pick<ActivityAnswers, 'regulated'> | null): string[] {
  return [
    'Décision signée des associés (procès-verbal)',
    'Statuts mis à jour',
    ...(a && a.regulated !== 'NO' ? [a.regulated === 'YES' ? 'Autorisation ou agrément de la nouvelle activité' : 'Autorisation ou agrément, si l’activité en demande un (l’équipe vérifie)'] : []),
    'Extrait RCCM actuel',
  ];
}
export function activityEvents(a: ActivityAnswers) {
  return [{ field: 'activity', before: a.currentActivity, after: activityAfter(a), effectiveDate: a.effectiveDate }];
}

// ---------- Réduction de capital (SARL / SARLU) ----------
// AUSCGIE révisé : le capital se réduit comme on modifie les statuts (art. 67, puis 358) ; jamais au détriment de l'égalité
// des associés (art. 366) ; par baisse de la valeur des parts ou de leur nombre ; la société ne rachète ses parts que pour
// une réduction qui n'est pas due à des pertes, sur autorisation donnée au gérant ; commissaire aux comptes informé 30 jours
// avant (art. 367) ; jamais sous le minimum légal sauf augmentation dans la même décision (art. 368, 369) ; hors pertes,
// opposition des créanciers pendant 30 jours après l'avis au journal d'annonces légales, rien n'est réalisé avant (art. 370).
// Le minimum de l'art. 311 (1 000 000 FCFA) vaut « sauf dispositions nationales contraires » : signalé, jamais tranché ici.
export const REDUCTION_CAUSES = { LOSSES: 'Effacer des pertes', REFUND: 'Rendre de l’argent aux associés' } as const;
export type ReductionCause = keyof typeof REDUCTION_CAUSES;
export const REDUCTION_METHODS = { NOMINAL: 'Baisser la valeur de chaque part', PARTS: 'Annuler des parts' } as const;
export type ReductionMethod = keyof typeof REDUCTION_METHODS;
/** Minimum de l'AUSCGIE art. 311, « sauf dispositions nationales contraires » : un capital plus bas est signalé à l'équipe. */
export const OHADA_SARL_MIN_CAPITAL = 1_000_000;
export type ReductionAnswers = {
  rccm: string; cause: ReductionCause; method: ReductionMethod; currentCapital: number; currentParts: number; amount: number;
  lossesAmount: number | null; accountsDate: string | null; hasAuditor: boolean; effectiveDate: string;
};
/** Chiffres dérivés : valeur d'une part avant / après, parts annulées, nouveau capital. */
export function reductionFigures(a: Pick<ReductionAnswers, 'method' | 'currentCapital' | 'currentParts' | 'amount'>) {
  const nominal = a.currentCapital / a.currentParts, newCapital = a.currentCapital - a.amount;
  return a.method === 'NOMINAL'
    ? { nominal, newCapital, cancelledParts: 0, totalParts: a.currentParts, newNominal: newCapital / a.currentParts, belowOhadaMinimum: newCapital < OHADA_SARL_MIN_CAPITAL }
    : { nominal, newCapital, cancelledParts: a.amount / nominal, totalParts: a.currentParts - a.amount / nominal, newNominal: nominal, belowOhadaMinimum: newCapital < OHADA_SARL_MIN_CAPITAL };
}
export function reductionAnswers(input: Record<string, unknown>, today: string): { error: string; step: number } | { value: ReductionAnswers } {
  const cause = String(input['cause'] ?? '');
  if (!(cause in REDUCTION_CAUSES)) return { error: 'Dis-nous pourquoi tu réduis le capital.', step: 0 };
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345 en Côte d’Ivoire).', step: 1 };
  const currentCapital = int(input['currentCapital']), currentParts = int(input['currentParts']);
  if (!Number.isSafeInteger(currentCapital) || currentCapital < MIN_NOMINAL || currentCapital > 1e12) return { error: 'Capital actuel : écris le montant en FCFA, comme dans tes statuts.', step: 1 };
  if (!Number.isSafeInteger(currentParts) || currentParts < 1 || currentParts > 1e8) return { error: 'Nombre de parts actuel : écris le nombre écrit dans tes statuts.', step: 1 };
  if (currentCapital % currentParts !== 0) return { error: 'Le capital divisé par le nombre de parts doit donner un montant rond : vérifie tes statuts.', step: 1 };
  const nominal = currentCapital / currentParts;
  if (nominal < MIN_NOMINAL) return { error: `Une part doit valoir au moins ${fcfa(MIN_NOMINAL)} (AUSCGIE art. 311) : vérifie tes statuts ou parle à un expert.`, step: 1 };
  const method = String(input['method'] ?? '');
  if (!(method in REDUCTION_METHODS)) return { error: 'Dis-nous comment le capital baisse : valeur des parts ou nombre de parts.', step: 2 };
  const amount = int(input['amount']);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount >= currentCapital) return { error: 'Montant de la réduction : plus de 0 et moins que le capital actuel.', step: 2 };
  if (method === 'NOMINAL') {
    if (amount % currentParts !== 0) return { error: `Chacune des ${currentParts} parts doit baisser du même montant : choisis un multiple de ${fcfa(currentParts)}.`, step: 2 };
    if (nominal - amount / currentParts < MIN_NOMINAL) return { error: `Une part doit garder au moins ${fcfa(MIN_NOMINAL)} (AUSCGIE art. 311) : réduis moins, ou annule des parts.`, step: 2 };
  } else if (amount % nominal !== 0) return { error: `Le montant doit être un multiple de la valeur d’une part (${fcfa(nominal)}).`, step: 2 };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date de la décision : date invalide.', step: 2 };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date de la décision : choisis une date dans l’année (avant ou après aujourd’hui).', step: 2 };
  let lossesAmount: number | null = null, accountsDate: string | null = null;
  if (cause === 'LOSSES') {
    lossesAmount = int(input['lossesAmount']);
    if (!Number.isSafeInteger(lossesAmount) || lossesAmount < 1 || lossesAmount > 1e12) return { error: 'Pertes : écris le montant des pertes inscrit dans les derniers comptes approuvés.', step: 3 };
    if (amount > lossesAmount) return { error: 'Pour effacer des pertes, la réduction ne peut pas dépasser le montant des pertes.', step: 3 };
    accountsDate = String(input['accountsDate'] ?? '');
    if (!isDate(accountsDate) || accountsDate > today || accountsDate > effectiveDate) return { error: 'Date d’approbation des comptes : une date passée, avant la décision de réduction.', step: 3 };
  }
  if (typeof input['hasAuditor'] !== 'boolean') return { error: 'Dis-nous si l’entreprise a un commissaire aux comptes.', step: 3 };
  return { value: { rccm, cause: cause as ReductionCause, method: method as ReductionMethod, currentCapital, currentParts, amount, lossesAmount, accountsDate, hasAuditor: input['hasAuditor'] as boolean, effectiveDate } };
}
export function reductionDocuments(a: Pick<ReductionAnswers, 'cause' | 'hasAuditor'> | null): string[] {
  return [
    'Décision signée des associés (procès-verbal) réduisant le capital',
    'Statuts mis à jour',
    ...(a?.cause === 'LOSSES' ? ['Derniers comptes approuvés montrant les pertes'] : []),
    ...(a ? ['Avis de réduction du capital publié dans un journal d’annonces légales'] : []),
    ...(a?.cause === 'REFUND' ? [ 'Preuve qu’aucun créancier ne s’est opposé dans les 30 jours, ou décision du tribunal sur les oppositions', 'Décision du gérant constatant la réduction'] : []),
    ...(a?.hasAuditor ? ['Rapport du commissaire aux comptes sur la réduction'] : []),
    'Extrait RCCM actuel',
  ];
}
export function reductionEvents(a: ReductionAnswers) {
  return [{ field: 'capital', before: fcfa(a.currentCapital), after: fcfa(a.currentCapital - a.amount), effectiveDate: a.effectiveDate }];
}

// ---------- Fermeture de l'entreprise : dissolution anticipée (SARL / SARLU) ----------
// AUSCGIE révisé : décision des associés aux conditions prévues pour modifier les statuts (art. 200 4°, 358 ; SARL : art. 384) ;
// effet à l'égard des tiers après l'avis au journal d'annonces légales, dépôt au RCCM et inscription modificative (art. 201, 202).
// Société à plusieurs associés ou associé unique personne physique : liquidation de plein droit (art. 201) ; liquidateur nommé à
// la majorité en capital (art. 206), associé ou tiers, personne morale possible (art. 207), rémunération fixée par la décision
// (art. 210), nomination publiée dans le mois (art. 266). Associé unique personne morale : transmission universelle du patrimoine
// sans liquidation, après 30 jours d'opposition des créanciers (art. 201). La clôture (comptes définitifs, quitus, radiation,
// art. 216 à 220) se fait dans les 3 ans : elle n'est pas dans ce modèle.
export const DISSOLUTION_REASONS = { STOPPED: 'L’activité s’arrête', LOSSES: 'Les pertes sont trop fortes', DONE: 'Le projet est terminé' } as const;
export type DissolutionReason = keyof typeof DISSOLUTION_REASONS;
export const SOLE_OWNER_KIND = { PERSON: 'Une personne', COMPANY: 'Une société' } as const;
export type SoleOwnerKind = keyof typeof SOLE_OWNER_KIND;
export type Liquidator = { name: string; address: string; isAssociate: boolean; fee: number | null };
export type DissolutionAnswers = {
  rccm: string; reason: DissolutionReason; soleOwner: SoleOwnerKind | null; ownerName: string | null;
  liquidator: Liquidator | null; correspondence: string | null; hasAuditor: boolean; effectiveDate: string;
};
/** Associé unique personne morale : transmission universelle du patrimoine, sans liquidation (AUSCGIE art. 201). */
export const isTransfer = (a: Pick<DissolutionAnswers, 'soleOwner'>) => a.soleOwner === 'COMPANY';
/** Étape des dernières questions (date, commissaire aux comptes) : une étape de moins sans liquidateur. */
export const dissolutionLastStep = (soleOwner: unknown) => soleOwner === 'COMPANY' ? 2 : 3;
export function dissolutionAnswers(input: Record<string, unknown>, today: string, legalForm: string): { error: string; step: number } | { value: DissolutionAnswers } {
  const reason = String(input['reason'] ?? '');
  if (!(reason in DISSOLUTION_REASONS)) return { error: 'Dis-nous pourquoi tu fermes l’entreprise.', step: 0 };
  let soleOwner: SoleOwnerKind | null = null;
  if (legalForm === 'SARLU') {
    const k = String(input['soleOwner'] ?? '');
    if (!(k in SOLE_OWNER_KIND)) return { error: 'Dis-nous si l’associé unique est une personne ou une société.', step: 0 };
    soleOwner = k as SoleOwnerKind;
  }
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345 en Côte d’Ivoire).', step: 1 };
  let ownerName: string | null = null, liquidator: Liquidator | null = null, correspondence: string | null = null;
  const last = soleOwner === 'COMPANY' ? 2 : 3;
  if (soleOwner === 'COMPANY') {
    ownerName = clean(input['ownerName'], 160);
    if (ownerName.length < 2 || ownerName.length > 160) return { error: 'Nom de la société associée unique : écris-le comme sur son extrait RCCM.', step: 1 };
  } else {
    const name = clean(input['liquidatorName'], 160), address = clean(input['liquidatorAddress'], 300);
    if (name.length < 3 || name.length > 160) return { error: 'Liquidateur : écris son prénom et son nom (ou le nom de la société).', step: 2 };
    if (address.length < 5 || address.length > 300) return { error: 'Adresse du liquidateur : écris la ville et le quartier.', step: 2 };
    if (typeof input['liquidatorIsAssociate'] !== 'boolean') return { error: 'Dis-nous si le liquidateur est associé.', step: 2 };
    if (typeof input['liquidatorPaid'] !== 'boolean') return { error: 'Dis-nous si le liquidateur est payé.', step: 2 };
    let fee: number | null = null;
    if (input['liquidatorPaid'] === true) {
      fee = int(input['liquidatorFee']);
      if (!Number.isSafeInteger(fee) || fee < 1 || fee > 1e10) return { error: 'Rémunération du liquidateur : écris le montant en FCFA.', step: 2 };
    }
    liquidator = { name, address, isAssociate: input['liquidatorIsAssociate'] as boolean, fee };
    correspondence = clean(input['correspondence'], 300);
    if (correspondence.length < 5 || correspondence.length > 300) return { error: 'Adresse pour le courrier pendant la fermeture : écris la ville, le quartier, la rue ou le lot.', step: last };
  }
  if (typeof input['hasAuditor'] !== 'boolean') return { error: 'Dis-nous si l’entreprise a un commissaire aux comptes.', step: last };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date de la décision : date invalide.', step: last };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date de la décision : choisis une date dans l’année (avant ou après aujourd’hui).', step: last };
  return { value: { rccm, reason: reason as DissolutionReason, soleOwner, ownerName, liquidator, correspondence, hasAuditor: input['hasAuditor'] as boolean, effectiveDate } };
}
export function dissolutionDocuments(a: DissolutionAnswers | null, legalForm: string): string[] {
  const single = legalForm === 'SARLU';
  if (a && isTransfer(a)) return [
    'Décision signée de l’associé unique (dissolution sans liquidation)',
    'Extrait RCCM de la société associée unique et pouvoir de son représentant',
    'Avis de dissolution publié dans un journal d’annonces légales',
    'Preuve qu’aucun créancier ne s’est opposé dans les 30 jours, ou décision du tribunal sur les oppositions',
    'Extrait RCCM actuel',
  ];
  return [
    single ? 'Décision signée de l’associé unique (dissolution et nomination du liquidateur)' : 'Décision signée des associés (procès-verbal) de dissolution et de nomination du liquidateur',
    'Acceptation signée du liquidateur',
    'Pièce d’identité du liquidateur (ou extrait RCCM si c’est une société)',
    'Avis de dissolution et de nomination du liquidateur publié dans un journal d’annonces légales',
    'Extrait RCCM actuel',
  ];
}
export function dissolutionEvents(a: DissolutionAnswers) {
  return [{ field: 'status', before: 'En activité', after: isTransfer(a) ? `Dissoute sans liquidation : patrimoine transmis à ${a.ownerName}` : `En liquidation · liquidateur : ${a.liquidator!.name}`, effectiveDate: a.effectiveDate }];
}

// ---------- Fin de la fermeture : clôture de la liquidation et radiation (SARL / SARLU) ----------
// AUSCGIE révisé : en fin de liquidation, les associés statuent sur les comptes définitifs, le quitus et la décharge du
// liquidateur et constatent la clôture (art. 217) ; sinon la juridiction compétente (art. 218, hors modèle) ; comptes déposés
// au RCCM (art. 219) ; radiation demandée dans le mois de la publication de la clôture (art. 220) ; avis de clôture signé par
// le liquidateur (art. 268) ; partage : nominal remboursé puis boni proportionnel aux parts (art. 237 à 240) ; clôture dans
// les 3 ans (art. 216). Associé unique société : radiation après le délai d'opposition et la transmission (art. 201).
// Des dettes impayées ne se clôturent pas ici : renvoi vers un expert. Les faits de la fermeture (date, liquidateur, suite)
// viennent de la fermeture inscrite, jamais du navigateur.
export const CLOSING_OUTCOMES = { BALANCE: 'Il reste de l’argent à partager', NONE: 'Il ne reste rien à partager', DEBTS: 'Des dettes restent impayées' } as const;
export type ClosingOutcome = keyof typeof CLOSING_OUTCOMES;
export const OPPOSITIONS = { NONE: 'Aucun créancier ne s’est opposé', RESOLVED: 'Des oppositions ont été réglées (rejet, paiement ou garantie)' } as const;
export type Oppositions = keyof typeof OPPOSITIONS;
export const DEBTS_REASON = 'Des dettes restent impayées : la fermeture ne peut pas se terminer ainsi. Prends rendez-vous avec un expert (le tribunal peut être nécessaire).';
export type DissolutionFacts = { date: string; transfer: boolean; liquidatorName: string | null; ownerName: string | null; rccm: string };
export type ClosingAnswers = {
  rccm: string; dissolution: DissolutionFacts; outcome: 'BALANCE' | 'NONE' | null; balance: number | null;
  accountsDate: string | null; oppositions: Oppositions | null; closingDate: string;
};
/** Étape des dates : une étape de moins quand il n'y a pas de liquidation. */
export const closingLastStep = (transfer: boolean) => transfer ? 2 : 3;
const addYears = (d: string, n: number) => `${Number(d.slice(0, 4)) + n}${d.slice(4)}`;
const daysBetween = (a: string, b: string) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000;
export function closingAnswers(input: Record<string, unknown>, today: string): { error: string; step: number } | { value: ClosingAnswers } {
  const f = (input['dissolution'] && typeof input['dissolution'] === 'object' ? input['dissolution'] : null) as Record<string, unknown> | null;
  if (!f || !isDate(String(f['date'] ?? '')) || typeof f['transfer'] !== 'boolean') return { error: 'Commence par « Fermer l’entreprise » : la fin de la fermeture vient après.', step: 0 };
  const dissolution: DissolutionFacts = { date: String(f['date']), transfer: f['transfer'] as boolean, liquidatorName: f['liquidatorName'] ? String(f['liquidatorName']) : null, ownerName: f['ownerName'] ? String(f['ownerName']) : null, rccm: String(f['rccm'] ?? '') };
  if (dissolution.transfer ? !dissolution.ownerName : !dissolution.liquidatorName) return { error: 'Commence par « Fermer l’entreprise » : la fin de la fermeture vient après.', step: 0 };
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345 en Côte d’Ivoire).', step: 1 };
  const closingDate = String(input['closingDate'] ?? '');
  if (dissolution.transfer) {
    const oppositions = String(input['oppositions'] ?? '');
    if (!(oppositions in OPPOSITIONS)) return { error: 'Dis-nous si des créanciers se sont opposés.', step: 2 };
    if (!isDate(closingDate) || closingDate > today) return { error: 'Date de la transmission : une date passée.', step: 2 };
    if (daysBetween(dissolution.date, closingDate) < 30) return { error: 'La transmission arrive au plus tôt 30 jours après la fermeture (délai laissé aux créanciers).', step: 2 };
    return { value: { rccm, dissolution, outcome: null, balance: null, accountsDate: null, oppositions: oppositions as Oppositions, closingDate } };
  }
  const outcome = String(input['outcome'] ?? '');
  if (!(outcome in CLOSING_OUTCOMES)) return { error: 'Dis-nous ce qui reste après avoir tout vendu et tout payé.', step: 2 };
  if (outcome === 'DEBTS') return { error: DEBTS_REASON, step: 2 };
  let balance: number | null = null;
  if (outcome === 'BALANCE') {
    balance = int(input['balance']);
    if (!Number.isSafeInteger(balance) || balance < 1 || balance > 1e12) return { error: 'Argent à partager : écris le montant en FCFA.', step: 2 };
  }
  const accountsDate = String(input['accountsDate'] ?? '');
  if (!isDate(accountsDate) || accountsDate > today || accountsDate < dissolution.date) return { error: 'Date des comptes de fin : une date passée, après la fermeture.', step: 3 };
  if (!isDate(closingDate) || closingDate < accountsDate) return { error: 'Date de la décision : le jour des comptes de fin ou après.', step: 3 };
  if (daysBetween(today, closingDate) > 365 || daysBetween(today, closingDate) < -365) return { error: 'Date de la décision : choisis une date dans l’année (avant ou après aujourd’hui).', step: 3 };
  if (closingDate > addYears(dissolution.date, 3)) return { error: 'Plus de 3 ans après la fermeture : la loi passe par le tribunal. Parle à un expert.', step: 3 };
  return { value: { rccm, dissolution, outcome: outcome as 'BALANCE' | 'NONE', balance, accountsDate, oppositions: null, closingDate } };
}
export function closingDocuments(a: ClosingAnswers | null, legalForm: string): string[] {
  if (a?.dissolution.transfer) return [
    'Déclaration signée constatant la transmission du patrimoine',
    'Preuve qu’aucun créancier ne s’est opposé, ou décision du tribunal sur les oppositions',
    'Demande de radiation signée',
    'Extrait RCCM actuel',
  ];
  return [
    legalForm === 'SARLU' ? 'Décision signée de l’associé unique (clôture de la liquidation)' : 'Décision signée des associés (procès-verbal) de clôture de la liquidation',
    'Comptes de fin de liquidation signés par le liquidateur',
    ...(a?.outcome === 'BALANCE' && legalForm !== 'SARLU' ? ['Tableau de partage signé'] : []),
    'Avis de clôture publié dans un journal d’annonces légales',
    'Demande de radiation signée par le liquidateur',
    'Extrait RCCM actuel (société en liquidation)',
  ];
}
export function closingEvents(a: ClosingAnswers) {
  const d = a.dissolution;
  return [{ field: 'status', before: d.transfer ? `Dissoute sans liquidation : patrimoine transmis à ${d.ownerName}` : `En liquidation · liquidateur : ${d.liquidatorName}`, after: d.transfer ? `Radiée du RCCM : patrimoine transmis à ${d.ownerName}` : 'Radiée du RCCM : liquidation clôturée', effectiveDate: a.closingDate }];
}

// ---------- Étapes de vie : après une fermeture inscrite, seule la fin de la fermeture reste possible ----------
export type LifeStage = 'ACTIVE' | 'DISSOLVED' | 'CLOSED';
export type ChangeRow = { type: string; status: string; answers: unknown; appliedAt?: string | null };
export function lifeStage(rows: readonly ChangeRow[]): LifeStage {
  if (rows.some(r => r.type === 'CLOTURE' && r.status === 'APPLIED')) return 'CLOSED';
  if (rows.some(r => r.type === 'DISSOLUTION' && r.status === 'APPLIED')) return 'DISSOLVED';
  return 'ACTIVE';
}
export function stageAllows(stage: LifeStage, type: string): Diagnostic {
  if (stage === 'CLOSED') return { ok: false, reason: 'Ton entreprise est fermée : plus aucune modification n’est possible.' };
  if (stage === 'DISSOLVED' && type !== 'CLOTURE') return { ok: false, reason: 'Ton entreprise est en fermeture : il reste seulement à terminer la fermeture.' };
  if (stage === 'ACTIVE' && type === 'CLOTURE') return { ok: false, reason: 'Commence par « Fermer l’entreprise » : la fin de la fermeture vient après.' };
  return { ok: true };
}
/** Paiements Sankofa selon l'étape de vie : null = autorisé, sinon le motif du refus. */
export function paymentAllowedAt(stage: LifeStage, product: string): string | null {
  if (stage === 'CLOSED') return 'Ton entreprise est fermée et radiée du registre : aucun paiement n’est possible pour elle.';
  if (stage === 'DISSOLVED' && product === 'FORMALISATION') return 'Ton entreprise est en fermeture : les frais de création ne s’appliquent plus.';
  return null;
}
/** Faits de la dernière fermeture inscrite (lus côté serveur dans la demande appliquée). */
export function dissolutionFacts(rows: readonly ChangeRow[]): DissolutionFacts | null {
  const r = rows.filter(x => x.type === 'DISSOLUTION' && x.status === 'APPLIED').sort((a, b) => String(b.appliedAt ?? '').localeCompare(String(a.appliedAt ?? '')))[0];
  if (!r) return null;
  const d = r.answers as DissolutionAnswers;
  return { date: d.effectiveDate, transfer: d.soleOwner === 'COMPANY', liquidatorName: d.liquidator?.name ?? null, ownerName: d.ownerName ?? null, rccm: d.rccm };
}

// ---------- Aiguillage par type ----------
export type ChangeAnswers = SeatAnswers | ManagerAnswers | CapitalAnswers | CessionAnswers | NameAnswers | ActivityAnswers | ReductionAnswers | DissolutionAnswers | ClosingAnswers;
/** legalForm : forme de l'entreprise (utile à la fermeture d'une SARLU, dont la suite dépend de l'associé unique). */
export function answersFor(type: ChangeType, input: Record<string, unknown>, today: string, legalForm = 'SARL'): { error: string; step?: number } | { value: ChangeAnswers } {
  if (type === 'DISSOLUTION') return dissolutionAnswers(input, today, legalForm);
  if (type === 'CLOTURE') return closingAnswers(input, today);
  if (type === 'SIEGE') return seatAnswers(input, today);
  if (type === 'GERANT') return managerAnswers(input, today);
  if (type === 'CAPITAL') return capitalAnswers(input, today);
  if (type === 'CESSION') return cessionAnswers(input, today);
  if (type === 'NOM') return nameAnswers(input, today);
  if (type === 'ACTIVITE') return activityAnswers(input, today);
  if (type === 'REDUCTION') return reductionAnswers(input, today);
  return { error: 'Cette modification arrive bientôt.' };
}
export function documentsFor(type: ChangeType, a: ChangeAnswers | null, legalForm = 'SARL', country?: string): string[] {
  if (type === 'CESSION') return cessionDocuments(a as CessionAnswers | null, legalForm);
  if (type === 'NOM') return nameDocuments(a as NameAnswers | null, country);
  if (type === 'ACTIVITE') return activityDocuments(a as ActivityAnswers | null);
  if (type === 'REDUCTION') return reductionDocuments(a as ReductionAnswers | null);
  if (type === 'DISSOLUTION') return dissolutionDocuments(a as DissolutionAnswers | null, legalForm);
  if (type === 'CLOTURE') return closingDocuments(a as ClosingAnswers | null, legalForm);
  if (type === 'GERANT') return managerDocuments((a as ManagerAnswers | null) ?? { departure: null, inStatutes: 'UNKNOWN' }, country);
  if (type === 'CAPITAL') return capitalDocuments(a as CapitalAnswers | null);
  return ohadaFiling(country) ? [...SEAT_DOCUMENTS] : [...NATIONAL_SEAT_DOCUMENTS];
}
export function eventsFor(type: ChangeType, a: ChangeAnswers, beforeSeat: string | null) {
  if (type === 'CAPITAL') return capitalEvents(a as CapitalAnswers);
  if (type === 'CESSION') return cessionEvents(a as CessionAnswers);
  if (type === 'NOM') return nameEvents(a as NameAnswers);
  if (type === 'ACTIVITE') return activityEvents(a as ActivityAnswers);
  if (type === 'REDUCTION') return reductionEvents(a as ReductionAnswers);
  if (type === 'DISSOLUTION') return dissolutionEvents(a as DissolutionAnswers);
  if (type === 'CLOTURE') return closingEvents(a as ClosingAnswers);
  return type === 'GERANT' ? managerEvents(a as ManagerAnswers) : seatEvents(a as SeatAnswers, beforeSeat);
}
export const FIELD_LABEL: Record<string, string> = { seat: 'Siège', manager: 'Gérant', co_manager: 'Co-gérant ajouté', capital: 'Capital social', shares: 'Parts sociales', name: 'Nom de l’entreprise', activity: 'Activité', status: 'Situation de l’entreprise' };
/** Message envoyé au dirigeant quand l'historique est mis à jour. */
export function appliedNotice(type: ChangeType, a: ChangeAnswers): string {
  if (type === 'NOM') return `Nouveau nom : ${fullName(a as NameAnswers)}.`;
  if (type === 'ACTIVITE') return `Nouvelle activité : ${activityAfter(a as ActivityAnswers)}.`;
  if (type === 'CESSION') { const c = a as CessionAnswers; return `Vente de parts inscrite : ${c.partsSold} parts de ${c.sellerName} à ${c.buyerName}.`; }
  if (type === 'CAPITAL') return `Nouveau capital : ${fcfa(capitalFigures(a as CapitalAnswers).newCapital)}.`;
  if (type === 'REDUCTION') return `Nouveau capital : ${fcfa(reductionFigures(a as ReductionAnswers).newCapital)}.`;
  if (type === 'CLOTURE') { const c = a as ClosingAnswers; return c.dissolution.transfer ? `Radiation inscrite : le patrimoine est passé à ${c.dissolution.ownerName}, l’entreprise est fermée.` : 'Radiation inscrite : la liquidation est clôturée, l’entreprise est fermée.'; }
  if (type === 'DISSOLUTION') { const d = a as DissolutionAnswers; return isTransfer(d) ? `Fermeture inscrite : le patrimoine passe à ${d.ownerName}.` : `Fermeture inscrite : l’entreprise est « en liquidation », liquidateur ${d.liquidator!.name}.`; }
  if (type === 'GERANT') { const m = a as ManagerAnswers; return `${m.mode === 'ADD' ? 'Co-gérant ajouté' : 'Nouveau gérant'} : ${managerName(m.manager)}.`; }
  const s = a as SeatAnswers; return `Nouveau siège : ${s.newAddress}, ${s.newCity}.`;
}
/** Résumé lisible d'une demande. full = aussi la pièce d'identité et la naissance (équipe, relecture avant envoi). */
export function summaryLines(type: ChangeType, a: ChangeAnswers, full = false): [string, string][] {
  if (type === 'CLOTURE') {
    const c = a as ClosingAnswers, d = c.dissolution;
    return [
      ['RCCM', c.rccm],
      ['Fermeture décidée le', d.date],
      ...(d.transfer ? [
        ['Patrimoine transmis à', d.ownerName ?? ''],
        ['Créanciers', OPPOSITIONS[c.oppositions!]],
        ['Transmission réalisée le', c.closingDate],
      ] as [string, string][] : [
        ['Liquidateur', d.liquidatorName ?? ''],
        ['Ce qui reste', c.outcome === 'BALANCE' ? `${CLOSING_OUTCOMES.BALANCE} : ${fcfa(c.balance!)}` : CLOSING_OUTCOMES.NONE],
        ['Comptes de fin arrêtés le', c.accountsDate ?? ''],
        ['Date de la décision de clôture', c.closingDate],
      ] as [string, string][]),
    ];
  }
  if (type === 'DISSOLUTION') {
    const d = a as DissolutionAnswers, l = d.liquidator;
    return [
      ['RCCM', d.rccm],
      ['Raison', DISSOLUTION_REASONS[d.reason]],
      ['Suite', isTransfer(d) ? `Sans liquidation : tout passe à ${d.ownerName}` : 'Liquidation par un liquidateur'],
      ...(l ? [
        ['Liquidateur', `${l.name}${l.isAssociate ? ' · associé' : ' · non associé'}`],
        ...(full ? [['Adresse du liquidateur', l.address]] as [string, string][] : []),
        ['Rémunération du liquidateur', l.fee === null ? 'Sans rémunération' : fcfa(l.fee)],
        ['Courrier pendant la fermeture', d.correspondence ?? ''],
      ] as [string, string][] : []),
      ['Commissaire aux comptes', d.hasAuditor ? 'Oui' : 'Non'],
      ['Date de la décision', d.effectiveDate],
    ];
  }
  if (type === 'REDUCTION') {
    const r = a as ReductionAnswers, f = reductionFigures(r);
    return [
      ['RCCM', r.rccm],
      ['Raison', REDUCTION_CAUSES[r.cause]],
      ['Capital', `${fcfa(r.currentCapital)} → ${fcfa(f.newCapital)}`],
      r.method === 'NOMINAL' ? ['Valeur d’une part', `${fcfa(f.nominal)} → ${fcfa(f.newNominal)}`] : ['Parts annulées', `${f.cancelledParts} sur ${r.currentParts} (${fcfa(f.nominal)} chacune)`],
      ...(r.lossesAmount !== null ? [['Pertes à effacer', fcfa(r.lossesAmount)], ['Comptes approuvés le', r.accountsDate ?? '']] as [string, string][] : []),
      ['Commissaire aux comptes', r.hasAuditor ? 'Oui' : 'Non'],
      ['Date de la décision', r.effectiveDate],
    ];
  }
  if (type === 'ACTIVITE') {
    const v = a as ActivityAnswers;
    return [['RCCM', v.rccm], [ACTIVITY_MODES[v.mode], v.newActivity], ['Activité actuelle', v.currentActivity], ['Autorisation nécessaire', REGULATED_LABEL[v.regulated]], ['Date d’effet', v.effectiveDate]];
  }
  if (type === 'NOM') {
    const n = a as NameAnswers;
    return [['RCCM', n.rccm], ['Nom', `${n.currentName} → ${n.newName}`], ...(n.acronym ? [['Sigle', n.acronym]] as [string, string][] : []), ['Nom vérifié au RCCM', NAME_CHECK[n.nameChecked]], ['Date d’effet', n.effectiveDate]];
  }
  if (type === 'CESSION') {
    const c = a as CessionAnswers;
    return [
      ['RCCM', c.rccm],
      ['Vendeur', `${c.sellerName} (${c.sellerParts} parts)`],
      ['Acheteur', `${c.buyerName} · ${BUYER_KIND[c.buyerKind]}${c.buyerKind === 'ASSOCIATE' ? ` (${c.buyerParts} parts)` : ''}`],
      ['Parts vendues', `${c.partsSold} sur ${c.totalParts} (${fcfa(c.nominal)} chacune)`],
      ['Prix', `${fcfa(c.price)} · ${PAYMENT_TERMS[c.paymentTerms]}`],
      ['Règles des statuts pour vendre', CLAUSE_LABEL[c.statutesClause]],
      ['Date de la vente', c.effectiveDate],
    ];
  }
  if (type === 'CAPITAL') {
    const c = a as CapitalAnswers, f = capitalFigures(c);
    return [
      ['RCCM', c.rccm],
      ['Apport', CAPITAL_MODES[c.mode]],
      ['Capital', `${fcfa(c.currentCapital)} → ${fcfa(f.newCapital)}`],
      c.mode === 'RESERVES' ? ['Valeur d’une part', `${fcfa(f.nominal)} → ${fcfa(f.newNominal)}`] : ['Parts nouvelles', `${f.newParts} × ${fcfa(f.nominal)}`],
      ...c.subscribers.map(s => [s.name, `${s.parts} parts${s.isAssociate ? '' : ' · nouvel associé'}${full && s.contribution ? ` · ${s.contribution}` : ''}`] as [string, string]),
      ...(c.reserveSource ? [['Sommes incorporées', RESERVE_SOURCES[c.reserveSource]]] as [string, string][] : []),
      ...(c.mode === 'CASH' ? [['Versé tout de suite', `${c.paidPercent} %`], ['Dépôt des fonds', c.depositary ?? '']] as [string, string][] : []),
      ...(c.commissaire ? [['Commissaire aux apports', c.commissaire]] as [string, string][] : []),
      ['Date de la décision', c.effectiveDate],
    ];
  }
  if (type === 'GERANT') {
    const m = a as ManagerAnswers, p = m.manager;
    const nat = findCountry(p.nationality);
    return [
      ['RCCM', m.rccm],
      [MANAGER_MODES[m.mode], m.mode === 'REPLACE' ? `${m.outgoingName} → ${managerName(p)}` : managerName(p)],
      ...(m.departure ? [['Départ', DEPARTURE_LABEL[m.departure]] as [string, string]] : []),
      ...(full ? [['Né(e) le', p.birthDate], ['Lieu de naissance', p.birthPlace], ['Nationalité', nat ? countryLabel(nat, 'fr') : p.nationality], ['Adresse', p.address], [ID_TYPES[p.idType], p.idNumber]] as [string, string][] : []),
      ['Déjà associé', p.isAssociate ? 'Oui' : 'Non'],
      ['Nommé dans les statuts', STATUTES_LABEL[m.inStatutes]],
      ['Date d’effet', m.effectiveDate],
    ];
  }
  const s = a as SeatAnswers;
  return [['RCCM', s.rccm], ['Siège', `${s.currentAddress} → ${s.newAddress}, ${s.newCity}`], ['Date d’effet', s.effectiveDate], ['Local', PREMISES_LABEL[s.premises]]];
}
