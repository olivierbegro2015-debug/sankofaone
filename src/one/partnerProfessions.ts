// Browser-safe list of partner professions (keys match the engine's partner_applications.profession values).
export const PROFESSION_LABELS: Record<string, string> = {
  notaire: 'Notaire', avocat: 'Avocat', conseiller_juridique: 'Conseiller juridique agréé', commissaire_justice: 'Commissaire de justice',
  cabinet_juridique_fiscal_comptable: 'Cabinet juridique, fiscal et comptable',
  expert_comptable: 'Expert-comptable', cabinet_gestion: 'Cabinet de gestion agréé', marketplace: 'Marketplace', courtier_assurance: 'Courtier en assurance',
  banque: 'Banque', agence_voyage: 'Agence de voyages',
  fenacci: 'FENACCI — Fédération nationale des acteurs du commerce de Côte d’Ivoire', ucci: 'UCCI — Union des commerçants de Côte d’Ivoire',
  gude_pme: 'GUDE-PME — Guichet unique de développement des PME de Côte d’Ivoire',
  cepici: 'CEPICI — Centre de promotion des investissements en Côte d’Ivoire',
  administration: 'Administration publique ou guichet unique de l’État',
  agence_pme: 'Agence de formalisation ou de développement des PME',
  editeur_logiciel: 'Éditeur de logiciels ou d’applications', services_numeriques: 'Entreprise de services numériques (ESN)',
  prestataire_confiance: 'Prestataire de services de confiance numérique (signature électronique)',
  fintech: 'Fintech — établissement de paiement ou de monnaie électronique',
  carte_jeunes: 'Opérateur Carte Jeunes CIV — agent habilité Business Pro',
};
/** Ce que l'équipe vérifie avant d'ouvrir l'accès (affiché au candidat). */
export const REGISTRATION_HINT: Record<string, string> = {
  banque: 'Numéro d’agrément de l’établissement bancaire',
  agence_voyage: 'Numéro de licence d’agence de voyages ou RCCM',
  fenacci: 'Référence du mandat ou de l’attestation de la FENACCI',
  ucci: 'Référence du mandat ou de l’attestation de l’UCCI',
  gude_pme: 'Référence de l’acte de désignation du représentant du GUDE-PME',
  cepici: 'Référence de l’acte de désignation du représentant du CEPICI',
  administration: 'Référence de l’acte qui désigne le représentant de l’administration',
  agence_pme: 'Référence de l’acte qui crée l’agence ou de son agrément',
  prestataire_confiance: 'Référence de l’autorisation ou de l’accréditation de prestataire de services de confiance',
  fintech: 'Numéro d’agrément d’établissement de paiement ou de monnaie électronique',
  carte_jeunes: 'Référence de l’habilitation Business Pro délivrée par le programme Carte Jeunes CIV',
};

/** Technology partners (cahier V6.1 « Technologique »). Payment and trust services are regulated: the country's authority is shown. */
export const TECH_PROFESSIONS = ['editeur_logiciel', 'services_numeriques', 'prestataire_confiance', 'fintech'];
/** Central banks that license payment / e-money institutions outside the CFA zones (official names). */
const CENTRAL_BANKS: Record<string, string> = {
  NG: 'Central Bank of Nigeria', GH: 'Bank of Ghana', KE: 'Central Bank of Kenya', UG: 'Bank of Uganda', TZ: 'Bank of Tanzania', RW: 'National Bank of Rwanda',
  MA: 'Bank Al-Maghrib', TN: 'Banque centrale de Tunisie', DZ: 'Banque d’Algérie', EG: 'Central Bank of Egypt', GN: 'Banque centrale de la République de Guinée',
  CD: 'Banque centrale du Congo', KM: 'Banque centrale des Comores', MG: 'Banky Foiben’i Madagasikara', MR: 'Banque centrale de Mauritanie',
};
/** Authority shown next to a regulated technology profession, for the partner's country (proper name, never translated). */
export function professionAuthority(profession: string, country: string, currency?: string): string {
  const c = country.toUpperCase();
  if (profession === 'fintech') return currency === 'XOF' ? 'BCEAO' : currency === 'XAF' ? 'COBAC' : CENTRAL_BANKS[c] ?? '';
  if (profession === 'prestataire_confiance') return c === 'CI' ? 'ARTCI' : '';
  return '';
}
/** Profession title for a country: the (translatable) label, then the country's authority when the activity is licensed. */
export function professionTitle(profession: string, country: string, currency?: string, tr: (s: string) => string = s => s): string {
  const label = tr(PROFESSION_LABELS[profession] ?? profession);
  const authority = professionAuthority(profession, country, currency);
  return authority ? `${label} · ${authority}` : label;
}
/** What the team checks before opening the access, for this country (company register number for unregulated tech firms). */
export function registrationHintFor(profession: string, country: string, ohada: boolean, currency?: string, tr: (s: string) => string = s => s): string {
  if (profession === 'editeur_logiciel' || profession === 'services_numeriques' || profession === 'cabinet_juridique_fiscal_comptable') return tr(ohada ? 'Numéro RCCM de l’entreprise' : 'Numéro d’immatriculation de l’entreprise au registre du commerce');
  const base = tr(REGISTRATION_HINT[profession] ?? 'Numéro d’inscription à l’ordre ou d’agrément');
  const authority = professionAuthority(profession, country, currency);
  return authority ? `${base} (${authority})` : base;
}

/** Organisations ivoiriennes : leur accès partenaire vaut pour la Côte d'Ivoire seulement. */
export const CI_ONLY_PROFESSIONS = ['fenacci', 'ucci', 'gude_pme', 'cepici', 'carte_jeunes'];
export const CI_ONLY_MESSAGE = 'La FENACCI, l’UCCI, le GUDE-PME, le CEPICI et les opérateurs Carte Jeunes CIV exercent en Côte d’Ivoire : choisis la Côte d’Ivoire.';

/** Institutions that formalize or pre-formalize informal entrepreneurs through the digital desk. In Côte d'Ivoire: the
 *  GUDE-PME and the CEPICI, each with its own desk and agents (owner's choice); elsewhere, the country's agency. */
export const AGENCY_PROFESSIONS = ['gude_pme', 'cepici', 'agence_pme'];
/** Public institutions (formalization agencies and State administrations): they join only through their country's digital desk, never listed among partners. */
export const PUBLIC_DESK_PROFESSIONS = [...AGENCY_PROFESSIONS, 'administration'];
export const deskAgencies = (country: string): ('gude_pme' | 'cepici' | 'agence_pme')[] => country.toUpperCase() === 'CI' ? ['gude_pme', 'cepici'] : ['agence_pme'];
/** First desk institution of the country (kept for single-choice screens). */
export const deskAgency = (country: string): 'gude_pme' | 'cepici' | 'agence_pme' => deskAgencies(country)[0]!;
export const NOT_CI_MESSAGE = 'En Côte d’Ivoire, le guichet numérique est réservé au GUDE-PME et au CEPICI.';
export const NOT_CI_PROFESSIONS = ['agence_pme'];

/** Partner journey shown on /partenaires — separate from the Sankofa One client journey. */
export const PARTNER_STEPS = ['Mon compte', 'Ma profession', 'Mon cabinet', 'Envoi', 'Vérification'] as const;

export type PartnerDraft = { profession: string; organization: string; country: string; registrationNumber: string; phone: string; message: string };

/** Step-by-step checks; the engine re-validates on submission. */
export function partnerDraftErrors(d: PartnerDraft, step: 'profession' | 'cabinet' | 'envoi', certified = false): string[] {
  const e: string[] = [];
  if (!(d.profession in PROFESSION_LABELS)) e.push('Choisis ta profession.');
  if (step === 'profession') return e;
  if (d.organization.trim().length < 2) e.push('Indique le nom de ton cabinet ou de ton entreprise.');
  if (d.registrationNumber.trim().length < 2) e.push('Indique ton numéro d’inscription à l’ordre, d’agrément ou d’immatriculation.');
  if (d.phone.replace(/[^\d]/g, '').length < 6) e.push('Indique un numéro de téléphone joignable.');
  if (!/^[A-Z]{2}$/.test(d.country)) e.push('Choisis ton pays d’exercice.');
  else if (CI_ONLY_PROFESSIONS.includes(d.profession) && d.country !== 'CI') e.push(CI_ONLY_MESSAGE);
  else if (NOT_CI_PROFESSIONS.includes(d.profession) && d.country === 'CI') e.push(NOT_CI_MESSAGE);
  if (step === 'envoi' && !certified) e.push('Confirme l’exactitude de tes informations et accepte leur vérification.');
  return e;
}
