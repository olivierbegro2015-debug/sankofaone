// V5.2 § 6 — existing company: who claims it (director or mandate holder) and how two claims on the same registry
// number are handled. Browser-safe; the engine applies the same rules. Nothing here edits a public register.
export const EXISTING_COMPANY_VERSION = 'EXISTING-2026-11-12';
export type ClaimRelation = 'DIRIGEANT' | 'MANDATAIRE' | 'SALARIE_DELEGUE';
export const CLAIM_RELATIONS: [ClaimRelation, string][] = [
  ['DIRIGEANT', 'Je suis le dirigeant (gérant, PDG, directeur général…)'],
  ['MANDATAIRE', 'Je suis mandataire du dirigeant (cabinet, conseil…)'],
  ['SALARIE_DELEGUE', 'Je suis salarié, avec une délégation écrite du dirigeant'],
];
export const isClaimRelation = (v: unknown): v is ClaimRelation => CLAIM_RELATIONS.some(([r]) => r === v);

/** Normalized key for « same registry number in the same country » (spaces, dashes and case ignored). */
export function referenceKey(country: string, reference: string): string {
  return `${country.toUpperCase()}:${reference.toUpperCase().normalize('NFKD').replace(/[^A-Z0-9]/g, '')}`;
}

/** Client side: a mandate holder or delegated employee must attach the written mandate (V52-012, AT-06). */
export function relationError(relation: unknown, mandateDocumentId: unknown): string | null {
  if (!isClaimRelation(relation)) return 'Indique ta qualité : dirigeant, mandataire ou salarié délégué.';
  if (relation !== 'DIRIGEANT' && (typeof mandateDocumentId !== 'string' || !mandateDocumentId)) return 'Ajoute le mandat ou la délégation écrite signée par le dirigeant.';
  return null;
}

/** Staff side, before recording the official proof of a claim: dispute and mandate checks (V52-013, AT-07). */
export function claimProofError(data: Record<string, unknown>, input: Record<string, unknown>): string | null {
  if (data['conflict'] === true && input['conflictResolved'] !== true) return 'Litige : ce numéro est revendiqué par une autre entreprise. Arbitre le litige avec une preuve supplémentaire avant de confirmer.';
  if (data['relation'] && data['relation'] !== 'DIRIGEANT' && input['mandateChecked'] !== true) return 'Vérifie le mandat ou la délégation du demandeur avant de confirmer.';
  return null;
}

/** Statuses of other claims on the same number that start a dispute (a rejected or draft claim does not). */
export const CONFLICTING_STATUSES = ['IN_REVIEW', 'OFFICIAL_PROOF_RECORDED'] as const;
