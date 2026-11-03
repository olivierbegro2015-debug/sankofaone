// Server-trusted price list (FCFA). Formalization fee excludes CEPICI regulatory fees.
export const PAYABLE = {
  FORMALISATION: { amount: 20_000, label: 'Honoraires de formalisation Sankofa (hors frais CEPICI)' },
  TPE: { amount: 5_000, label: 'Abonnement Sankofa One TPE — 1 mois' },
  PME: { amount: 15_000, label: 'Abonnement Sankofa One PME — 1 mois' },
} as const;
export type PayableProduct = keyof typeof PAYABLE;
