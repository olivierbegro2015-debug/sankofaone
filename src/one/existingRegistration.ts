// V5.1 § 3 (choice C) — an already registered company. The client submits its certificate; only the team, after an
// authenticity check with the issuing authority, records the official proof that unlocks the modules.
export const EXISTING_ORIGIN = 'EXISTING_REGISTRATION';
export const CLAIM_FIELDS = ['origin', 'claimedReference', 'claimDocumentId', 'claimedAt'] as const;
export const isRegistrationClaim = (r: { kind: string; data?: Record<string, unknown> }) => r.kind === 'formalizations' && r.data?.['origin'] === EXISTING_ORIGIN;

export function claimError(input: { intent: string | null | undefined; reference: string; hasDocument: boolean; alreadyFormed: boolean; pending: boolean }): string | null {
  if (input.intent !== 'ALREADY_REGISTERED') return 'Cette vérification concerne les entreprises déjà enregistrées.';
  if (input.alreadyFormed) return 'Ton immatriculation est déjà confirmée.';
  if (input.pending) return 'Ta preuve est déjà en cours de vérification.';
  const ref = input.reference.trim();
  if (ref.length < 3 || ref.length > 80) return 'Indique le numéro d’immatriculation (RCCM ou équivalent).';
  if (!input.hasDocument) return 'Choisis le certificat d’immatriculation déposé dans tes documents.';
  return null;
}
