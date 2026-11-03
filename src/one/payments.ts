// Server-trusted price list (FCFA). Formalization fee excludes CEPICI regulatory fees.
export const PAYABLE = {
  FORMALISATION: { amount: 20_000, label: 'Honoraires de formalisation Sankofa (hors frais CEPICI)' },
  TPE: { amount: 5_000, label: 'Abonnement Sankofa One TPE — 1 mois' },
  PME: { amount: 15_000, label: 'Abonnement Sankofa One PME — 1 mois' },
} as const;
export type PayableProduct = keyof typeof PAYABLE;

// Contenu des abonnements mensuels (affiché sur l'accueil et dans l'espace client).
export const PLANS = [
  { id: 'TPE', name: 'TPE', amount: 5_000, spaces: 'Espace Gérer', audience: 'Entrepreneurs individuels et très petites entreprises',
    features: ['Factures et devis conformes, numérotés automatiquement', 'Journal de caisse et suivi des recettes / dépenses', 'Calendrier fiscal automatique avec rappels d’échéances', 'Coffre-fort de documents et signature électronique', 'Djeli, l’assistant IA, dans votre langue'] },
  { id: 'PME', name: 'PME', amount: 15_000, spaces: 'Gérer · Sécuriser · Développer', audience: 'PME avec associés, salariés ou partenaires',
    features: ['Tout ce qui est inclus dans l’offre TPE', 'Contrats Kora automatisés (OHADA et droit ivoirien)', 'Suivi des autorisations, licences et échéances juridiques', 'Dossiers de financement et opportunités d’affaires', 'Revue par l’équipe Legalis Africa des contrats soumis'] },
] as const;
export const SUBSCRIPTION_DAYS = 30;
