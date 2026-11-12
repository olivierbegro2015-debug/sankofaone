// Côte d'Ivoire entreprenant pathway (decision of 12/11/2026): Sankofa One prepares NO dossier. It sends the person
// to the official e-Entreprenant platform of Côte d'Ivoire PME and offers an AI guide that only explains.
// Browser-safe. Platform address pde.ci given by the owner on 12/11/2026 and read the same day.
export const E_ENTREPRENANT = {
  country: 'CI',
  name: 'e-Entreprenant',
  operator: 'Côte d’Ivoire PME',
  site: 'pde.ci',
  url: 'https://pde.ci/',
  loginUrl: 'https://pde.ci/login',
  urlConfirmed: true as boolean,
  verifiedAt: '2026-11-12',
} as const;
export const E_GUIDE_VERSION = 'EENT-GUIDE-2026-11-12.2';

/** What the platform itself says (home page read on 12/11/2026). Only these facts may describe it. */
export const E_SITE_FACTS = [
  'pde.ci se présente comme « la plateforme de services des entreprenants de Côte d’Ivoire » ; on y accède à son espace personnel par « Accéder à mon espace personnel » (pde.ci/login).',
  'Étape 1 : l’entreprenant est identifié sur son lieu d’activité et reçoit sa carte d’entreprenant.',
  'Étape 2 : il exprime ses besoins dans son espace (financement, approvisionnement, formation…).',
  'Étape 3 : un agent vient à sa rencontre pour lui proposer des services.',
  'Étape 4 : il accepte, s’il le veut, le partage de ses données pour être mis en relation avec un partenaire (startups d’approvisionnement, ventes, financement, formation, emploi, santé).',
] as const;

/** In these countries the entreprenant status is handled only by redirection + AI guide (no Sankofa dossier). */
export const redirectOnlyEntreprenant = (country: string | undefined) => country === E_ENTREPRENANT.country;

export const GUIDE_QUESTIONS = [
  'Le statut d’entreprenant est-il fait pour moi ?',
  'Quelles pièces dois-je avoir sous la main ?',
  'Comment se passe l’inscription sur e-Entreprenant ?',
  'Combien ça coûte et combien de temps ça dure ?',
] as const;

export const GUIDE_LIMITS = { messages: 12, chars: 1500 } as const;
