// Lot 5 : dépôt physique en région en Côte d'Ivoire (avenant V4.2). Règles pures partagées par le moteur, les écrans et les tests.
// Sankofa One ne garde pas l'argent des clients : les frais officiels sont payés à l'autorité, les débours sont justifiés et plafonnés.
import { REGIONAL_EXTRA_TRIP_FCFA, REGIONAL_PACKS, type RegionalPack } from './payments';
import { SANKOFA_FORMALIZATION_FEE } from './simulator';
import { ABIDJAN_DISTRICT, foldCity } from './authorityRouting';

export const REGIONAL_VERSION = 'REGION-CI-2026-11-23';
export type Line = { label: string; amount: number | null };
export type QuoteInput = { pack: RegionalPack; disbursements: Line[]; officialFees: Line[] };
export type QuoteStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
export type MissionKind = 'DEPOT' | 'RETRAIT' | 'COMPLEMENT';
export type CustodyAction = 'RECEIVED_FROM_CLIENT' | 'HANDED_TO_CORRESPONDENT' | 'DEPOSITED_AT_AUTHORITY' | 'COLLECTED_FROM_AUTHORITY' | 'RETURNED_TO_CLIENT';

export const MISSION_LABEL: Record<MissionKind, string> = { DEPOT: 'Dépôt', RETRAIT: 'Retrait', COMPLEMENT: 'Complément' };
export const CUSTODY_LABEL: Record<CustodyAction, string> = {
  RECEIVED_FROM_CLIENT: 'Originaux reçus du client', HANDED_TO_CORRESPONDENT: 'Remis au correspondant', DEPOSITED_AT_AUTHORITY: 'Déposés à l’autorité',
  COLLECTED_FROM_AUTHORITY: 'Retirés à l’autorité', RETURNED_TO_CLIENT: 'Rendus au client',
};
export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = { DRAFT: 'Brouillon', SENT: 'Envoyé au client', ACCEPTED: 'Accepté', DECLINED: 'Refusé', CANCELLED: 'Annulé' };
export const MAX_MISSION_CAP_FCFA = 100_000;

/** Dossier régional : Côte d'Ivoire, hors district d'Abidjan, jamais pour un entreprenant (e-Entreprenant). */
export function isRegional(country: string, city: string | undefined, entreprenant: boolean): boolean {
  const c = foldCity(city ?? '');
  return country === 'CI' && !entreprenant && c.length >= 2 && !(ABIDJAN_DISTRICT as readonly string[]).includes(c);
}

export type Eligibility = { ok: boolean; reasons: string[] };
/** Envoi d'un devis : vente ouverte, dossier régional, voie de dépôt visée et correspondant validé dans la ville. */
export function sendEligibility(o: { salesOpen: boolean; regional: boolean; circuitValidated: boolean; correspondentValidated: boolean }): Eligibility {
  const reasons = [
    ...(o.salesOpen ? [] : ['Vente fermée : le devis reste un brouillon interne.']),
    ...(o.regional ? [] : ['Le siège n’est pas en région (hors Abidjan) ou le dossier est un entreprenant.']),
    ...(o.circuitValidated ? [] : ['Aucune voie de dépôt visée pour cette ville (onglet Lieux de dépôt).']),
    ...(o.correspondentValidated ? [] : ['Aucun correspondant validé dans cette ville.']),
  ];
  return { ok: reasons.length === 0, reasons };
}

const okLine = (l: Line, allowUnknown: boolean) => typeof l.label === 'string' && l.label.trim().length >= 2 && l.label.length <= 120
  && (l.amount === null ? allowUnknown : Number.isInteger(l.amount) && l.amount >= 0 && l.amount <= 1_000_000);

export function quoteError(i: QuoteInput): string | null {
  if (!Object.prototype.hasOwnProperty.call(REGIONAL_PACKS, i.pack)) return 'Choisis P1, P2 ou P3.';
  if (i.disbursements.length > 10 || i.officialFees.length > 10) return 'Dix lignes au plus par partie.';
  if (!i.disbursements.every(l => okLine(l, false))) return 'Chaque débours a un libellé et un montant estimé.';
  // Frais officiels : montant repris de l'ordre de recette, sinon laissé « à confirmer » (jamais inventé).
  if (!i.officialFees.every(l => okLine(l, true))) return 'Chaque frais officiel a un libellé ; son montant reste vide s’il n’est pas connu.';
  return null;
}

export type QuoteTotals = { base: number; supplement: number; extra: number; sankofaTotal: number; disbursementsTotal: number; officialKnown: number; officialUnknown: number };
/** Quatre parties séparées : seuls les honoraires et le supplément sont des prix Sankofa ; débours et frais officiels sont à part. */
export function quoteTotals(i: QuoteInput, extraTrips = 0): QuoteTotals {
  const supplement = REGIONAL_PACKS[i.pack].supplement;
  const extra = extraTrips * REGIONAL_EXTRA_TRIP_FCFA;
  return {
    base: SANKOFA_FORMALIZATION_FEE, supplement, extra, sankofaTotal: SANKOFA_FORMALIZATION_FEE + supplement + extra,
    disbursementsTotal: i.disbursements.reduce((a, l) => a + (l.amount ?? 0), 0),
    officialKnown: i.officialFees.reduce((a, l) => a + (l.amount ?? 0), 0), officialUnknown: i.officialFees.filter(l => l.amount === null).length,
  };
}
export const amendmentTotal = (extraTrips: number) => extraTrips * REGIONAL_EXTRA_TRIP_FCFA;

/** Nombre de missions permis : celles du pack + déplacements en plus acceptés par avenant. */
export const missionsAllowed = (pack: RegionalPack, acceptedExtraTrips: number) => REGIONAL_PACKS[pack].missions + acceptedExtraTrips;

export function missionError(o: { quoteStatus: QuoteStatus; planned: number; allowed: number; capFcfa: number; correspondentValidated: boolean }): string | null {
  if (o.quoteStatus !== 'ACCEPTED') return 'Le client doit d’abord accepter le devis.';
  if (!o.correspondentValidated) return 'Choisis un correspondant validé.';
  if (o.planned >= o.allowed) return 'Toutes les missions du pack sont prévues : propose un avenant au client pour un déplacement en plus.';
  if (!Number.isInteger(o.capFcfa) || o.capFcfa < 0 || o.capFcfa > MAX_MISSION_CAP_FCFA) return `Plafond de débours entre 0 et ${MAX_MISSION_CAP_FCFA.toLocaleString('fr-FR')} FCFA.`;
  return null;
}
/** Une mission de dépôt ou de retrait n'est terminée qu'avec la référence du reçu ; la dépense ne dépasse pas le plafond. */
export function missionDoneError(kind: MissionKind, proofReference: string, spent: number, cap: number): string | null {
  if (kind !== 'COMPLEMENT' && proofReference.trim().length < 3) return 'Indique la référence du reçu de dépôt ou de retrait.';
  if (!Number.isInteger(spent) || spent < 0) return 'Dépense invalide.';
  if (spent > cap) return 'La dépense dépasse le plafond de la mission.';
  return null;
}

const CUSTODY_NEXT: Record<CustodyAction | 'NONE', CustodyAction[]> = {
  NONE: ['RECEIVED_FROM_CLIENT'],
  RECEIVED_FROM_CLIENT: ['HANDED_TO_CORRESPONDENT', 'RETURNED_TO_CLIENT'],
  HANDED_TO_CORRESPONDENT: ['DEPOSITED_AT_AUTHORITY', 'RETURNED_TO_CLIENT'],
  DEPOSITED_AT_AUTHORITY: ['COLLECTED_FROM_AUTHORITY'],
  COLLECTED_FROM_AUTHORITY: ['HANDED_TO_CORRESPONDENT', 'RETURNED_TO_CLIENT'],
  RETURNED_TO_CLIENT: ['RECEIVED_FROM_CLIENT'],
};
/** Garde des originaux : chaque passage de main suit l'ordre et nomme le porteur. */
export const custodyNext = (last: CustodyAction | null): CustodyAction[] => CUSTODY_NEXT[last ?? 'NONE'];
