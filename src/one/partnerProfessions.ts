// Browser-safe list of partner professions (keys match the engine's partner_applications.profession values).
export const PROFESSION_LABELS: Record<string, string> = {
  notaire: 'Notaire', avocat: 'Avocat', conseiller_juridique: 'Conseiller juridique agréé', commissaire_justice: 'Commissaire de justice',
  expert_comptable: 'Expert-comptable', cabinet_gestion: 'Cabinet de gestion agréé', marketplace: 'Marketplace', courtier_assurance: 'Courtier en assurance',
  banque: 'Banque', agence_voyage: 'Agence de voyages',
  fenacci: 'FENACCI — Fédération nationale des acteurs du commerce de Côte d’Ivoire', ucci: 'UCCI — Union des commerçants de Côte d’Ivoire',
  gude_pme: 'GUDE-PME — Guichet unique de développement des PME de Côte d’Ivoire',
  administration: 'Administration publique ou guichet unique de l’État',
  agence_pme: 'Agence de formalisation ou de développement des PME',
};
/** Ce que l'équipe vérifie avant d'ouvrir l'accès (affiché au candidat). */
export const REGISTRATION_HINT: Record<string, string> = {
  banque: 'Numéro d’agrément de l’établissement bancaire',
  agence_voyage: 'Numéro de licence d’agence de voyages ou RCCM',
  fenacci: 'Référence du mandat ou de l’attestation de la FENACCI',
  ucci: 'Référence du mandat ou de l’attestation de l’UCCI',
  gude_pme: 'Référence de l’acte de désignation du représentant du GUDE-PME',
  administration: 'Référence de l’acte qui désigne le représentant de l’administration',
  agence_pme: 'Référence de l’acte qui crée l’agence ou de son agrément',
};

/** Organisations ivoiriennes : leur accès partenaire vaut pour la Côte d'Ivoire seulement. */
export const CI_ONLY_PROFESSIONS = ['fenacci', 'ucci', 'gude_pme'];
export const CI_ONLY_MESSAGE = 'La FENACCI, l’UCCI et le GUDE-PME exercent en Côte d’Ivoire : choisis la Côte d’Ivoire.';

/** Agencies that formalize or pre-formalize informal entrepreneurs through the digital desk. In Côte d'Ivoire this is
 *  the GUDE-PME only (owner's choice); elsewhere, the country's formalization or SME development agency. */
export const AGENCY_PROFESSIONS = ['gude_pme', 'agence_pme'];
export const deskAgency = (country: string): 'gude_pme' | 'agence_pme' => country.toUpperCase() === 'CI' ? 'gude_pme' : 'agence_pme';
export const NOT_CI_MESSAGE = 'En Côte d’Ivoire, le guichet numérique des agences est réservé au GUDE-PME.';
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
