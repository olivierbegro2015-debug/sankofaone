// Lot C1 (F15) : modifications d'entreprise. Règles pures partagées (navigateur + serveur).
// Types ouverts : transfert de siège (à l'intérieur du pays) puis changement de gérant, pour les SARL / SARLU de Côte d'Ivoire.
// Prix : honoraires Sankofa (liste serveur PAYABLE.MODIFICATION) + frais du tribunal de commerce repris
// de l'ordre de recette officiel, jamais estimés ni inventés. Aucun statut officiel n'est simulé :
// la fiche n'est mise à jour qu'après la preuve officielle vérifiée par l'équipe.
import { PAYABLE } from './payments';
import { isDate } from './amendments';
import { countryLabel, findCountry } from './countrySearch';

export const CHANGE_TYPES = ['SIEGE', 'GERANT', 'CAPITAL', 'CESSION', 'NOM', 'ACTIVITE', 'REDUCTION', 'DISSOLUTION'] as const;
export type ChangeType = typeof CHANGE_TYPES[number];
export const CHANGE_LABEL: Record<ChangeType, string> = {
  SIEGE: 'Changer l’adresse du siège', GERANT: 'Changer de gérant', CAPITAL: 'Augmenter le capital', CESSION: 'Vendre des parts',
  NOM: 'Changer le nom', ACTIVITE: 'Changer d’activité', REDUCTION: 'Réduire le capital', DISSOLUTION: 'Fermer l’entreprise',
};
/** Types ouverts aujourd'hui (les autres suivent, un par un, dans l'ordre du plan). */
export const OPEN_TYPES: readonly ChangeType[] = ['SIEGE', 'GERANT'];
export const SEAT_FORMS = ['SARL', 'SARLU'] as const;
/** Clé de la règle versionnée (Lot B) qui fixe l'organe, le quorum et la majorité ; aucun seuil n'est écrit ici. */
export const RULE_KEY: Partial<Record<ChangeType, string>> = { SIEGE: 'ci.sarl.transfert_siege', GERANT: 'ci.sarl.changement_gerant' };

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
  if (business.country !== 'CI') return { ok: false, reason: 'Pour l’instant, seule la Côte d’Ivoire est ouverte. Prends rendez-vous avec un expert de ton pays.' };
  if (!(SEAT_FORMS as readonly string[]).includes(business.legalForm)) return { ok: false, reason: 'Pour l’instant, seules les SARL et SARLU sont ouvertes. Prends rendez-vous avec un expert.' };
  if (type === 'SIEGE' && answers.sameCountry !== true) return { ok: false, reason: 'Un siège qui part dans un autre pays demande un expert : ce n’est pas un simple changement d’adresse.' };
  return { ok: true };
}

export type SeatAnswers = { sameCountry: true; rccm: string; currentAddress: string; newAddress: string; newCity: string; effectiveDate: string; premises: 'LEASE' | 'DOMICILIATION' | 'OWNED' };
export const PREMISES_LABEL: Record<SeatAnswers['premises'], string> = { LEASE: 'Je loue (bail)', DOMICILIATION: 'Domiciliation', OWNED: 'Le local m’appartient' };
const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max + 1);

/** Questions utiles du transfert de siège : erreur lisible, ou réponses nettoyées. */
export function seatAnswers(input: Record<string, unknown>, today: string): { error: string } | { value: SeatAnswers } {
  if (input['sameCountry'] !== true) return { error: 'Le nouveau siège doit rester en Côte d’Ivoire.' };
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345).' };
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

export type QuoteLine = { label: string; amount: number | null; payTo: 'SANKOFA' | 'TRIBUNAL' };
/** Devis séparé : les honoraires Sankofa et les frais du tribunal ne sont jamais additionnés en un seul paiement. */
export function quote(c: { sankofaFee: number; registryFee: number | null }): { lines: QuoteLine[]; sankofaTotal: number; registryPending: boolean } {
  const vat = Math.round(c.sankofaFee * VAT_RATE_FEES);
  return {
    lines: [
      { label: 'Honoraires Sankofa (modification)', amount: c.sankofaFee, payTo: 'SANKOFA' },
      { label: 'TVA sur les honoraires (0 %)', amount: vat, payTo: 'SANKOFA' },
      { label: 'Frais du tribunal de commerce (ordre de recette)', amount: c.registryFee, payTo: 'TRIBUNAL' },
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
export function nextStep(c: { status: ChangeStatus; paid: boolean; registryFee: number | null; decisionDocumentId: string | null; type?: ChangeType }): string {
  switch (c.status) {
    case 'SUBMITTED': return 'L’équipe prépare ton devis avec les frais officiels du tribunal.';
    case 'QUOTED': case 'ACTS_DRAFTED':
      if (!c.paid) return 'Paie les honoraires Sankofa, puis joins la décision signée par les associés.';
      return 'Joins la décision signée par les associés.';
    case 'SIGNED': return c.paid ? 'L’équipe dépose ton dossier au tribunal de commerce.' : 'Paie les honoraires Sankofa pour lancer le dépôt.';
    case 'FILED': return 'Dès que le tribunal rend le nouvel extrait RCCM, mets-le dans tes documents : l’équipe le vérifie.';
    case 'APPLIED': return c.type === 'GERANT' ? 'C’est fait : le changement de gérant est inscrit dans l’historique de ton entreprise.' : 'C’est fait : ta fiche porte la nouvelle adresse.';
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
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345).' };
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
export function managerDocuments(a: Pick<ManagerAnswers, 'departure' | 'inStatutes'>): string[] {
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

// ---------- Aiguillage par type ----------
export type ChangeAnswers = SeatAnswers | ManagerAnswers;
export function answersFor(type: ChangeType, input: Record<string, unknown>, today: string): { error: string } | { value: ChangeAnswers } {
  if (type === 'SIEGE') return seatAnswers(input, today);
  if (type === 'GERANT') return managerAnswers(input, today);
  return { error: 'Cette modification arrive bientôt.' };
}
export function documentsFor(type: ChangeType, a: ChangeAnswers | null): string[] {
  if (type === 'GERANT') return managerDocuments((a as ManagerAnswers | null) ?? { departure: null, inStatutes: 'UNKNOWN' });
  return [...SEAT_DOCUMENTS];
}
export function eventsFor(type: ChangeType, a: ChangeAnswers, beforeSeat: string | null) {
  return type === 'GERANT' ? managerEvents(a as ManagerAnswers) : seatEvents(a as SeatAnswers, beforeSeat);
}
export const FIELD_LABEL: Record<string, string> = { seat: 'Siège', manager: 'Gérant', co_manager: 'Co-gérant ajouté' };
/** Message envoyé au dirigeant quand l'historique est mis à jour. */
export function appliedNotice(type: ChangeType, a: ChangeAnswers): string {
  if (type === 'GERANT') { const m = a as ManagerAnswers; return `${m.mode === 'ADD' ? 'Co-gérant ajouté' : 'Nouveau gérant'} : ${managerName(m.manager)}.`; }
  const s = a as SeatAnswers; return `Nouveau siège : ${s.newAddress}, ${s.newCity}.`;
}
/** Résumé lisible d'une demande. full = aussi la pièce d'identité et la naissance (équipe, relecture avant envoi). */
export function summaryLines(type: ChangeType, a: ChangeAnswers, full = false): [string, string][] {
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
