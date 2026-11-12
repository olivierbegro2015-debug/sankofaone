// Côte d'Ivoire entreprenant pathway (decision of 12/11/2026): Sankofa One prepares NO dossier. It sends the person
// to the official e-Entreprenant platform of Côte d'Ivoire PME and offers an AI guide that only explains.
// Browser-safe. The direct platform address is still to be confirmed with Côte d'Ivoire PME (operator's site used meanwhile).
export const E_ENTREPRENANT = {
  country: 'CI',
  name: 'e-Entreprenant',
  operator: 'Côte d’Ivoire PME',
  url: 'https://cipme.ci/',
  urlConfirmed: false as boolean,
  verifiedAt: '2026-11-12',
} as const;
export const E_GUIDE_VERSION = 'EENT-GUIDE-2026-11-12.1';

/** In these countries the entreprenant status is handled only by redirection + AI guide (no Sankofa dossier). */
export const redirectOnlyEntreprenant = (country: string | undefined) => country === E_ENTREPRENANT.country;

export const GUIDE_QUESTIONS = [
  'Le statut d’entreprenant est-il fait pour moi ?',
  'Quelles pièces dois-je avoir sous la main ?',
  'Comment se passe l’inscription sur e-Entreprenant ?',
  'Combien ça coûte et combien de temps ça dure ?',
] as const;

export const GUIDE_LIMITS = { messages: 12, chars: 1500 } as const;
