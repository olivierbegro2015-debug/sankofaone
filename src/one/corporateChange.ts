// Lot C1 (F15) : modifications d'entreprise. Règles pures partagées (navigateur + serveur).
// Premier type ouvert : transfert de siège d'une SARL / SARLU en Côte d'Ivoire, à l'intérieur du pays.
// Prix : honoraires Sankofa (liste serveur PAYABLE.MODIFICATION) + frais du tribunal de commerce repris
// de l'ordre de recette officiel, jamais estimés ni inventés. Aucun statut officiel n'est simulé :
// la fiche n'est mise à jour qu'après la preuve officielle vérifiée par l'équipe.
import { PAYABLE } from './payments';
import { isDate } from './amendments';

export const CHANGE_TYPES = ['SIEGE', 'GERANT', 'CAPITAL', 'CESSION', 'NOM', 'ACTIVITE', 'REDUCTION', 'DISSOLUTION'] as const;
export type ChangeType = typeof CHANGE_TYPES[number];
export const CHANGE_LABEL: Record<ChangeType, string> = {
  SIEGE: 'Changer l’adresse du siège', GERANT: 'Changer de gérant', CAPITAL: 'Augmenter le capital', CESSION: 'Vendre des parts',
  NOM: 'Changer le nom', ACTIVITE: 'Changer d’activité', REDUCTION: 'Réduire le capital', DISSOLUTION: 'Fermer l’entreprise',
};
/** Types ouverts aujourd'hui (les autres suivent, un par un, dans l'ordre du plan). */
export const OPEN_TYPES: readonly ChangeType[] = ['SIEGE'];
export const SEAT_FORMS = ['SARL', 'SARLU'] as const;
/** Clé de la règle versionnée (Lot B) qui fixe l'organe, le quorum et la majorité ; aucun seuil n'est écrit ici. */
export const RULE_KEY: Partial<Record<ChangeType, string>> = { SIEGE: 'ci.sarl.transfert_siege' };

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
  if (answers.sameCountry !== true) return { ok: false, reason: 'Un siège qui part dans un autre pays demande un expert : ce n’est pas un simple changement d’adresse.' };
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
export function nextStep(c: { status: ChangeStatus; paid: boolean; registryFee: number | null; decisionDocumentId: string | null }): string {
  switch (c.status) {
    case 'SUBMITTED': return 'L’équipe prépare ton devis avec les frais officiels du tribunal.';
    case 'QUOTED': case 'ACTS_DRAFTED':
      if (!c.paid) return 'Paie les honoraires Sankofa, puis joins la décision signée par les associés.';
      return 'Joins la décision signée par les associés.';
    case 'SIGNED': return c.paid ? 'L’équipe dépose ton dossier au tribunal de commerce.' : 'Paie les honoraires Sankofa pour lancer le dépôt.';
    case 'FILED': return 'Dès que le tribunal rend le nouvel extrait RCCM, mets-le dans tes documents : l’équipe le vérifie.';
    case 'APPLIED': return 'C’est fait : ta fiche porte la nouvelle adresse.';
    case 'CANCELLED': return 'Demande annulée.';
    case 'REJECTED': return 'Demande refusée par l’équipe.';
  }
}
