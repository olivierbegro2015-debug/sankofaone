// Règles partagées de l'accès multi-clients des partenaires comptables et de gestion.
// Le dirigeant invite un partenaire validé ; le partenaire prépare (rôle ASSISTANT) sans pouvoir valider.
import { APPOINTMENT_PROFESSIONS } from './appointments';
import { TRAVEL_PROFESSION } from './travel';

export const ADVISOR_PROFESSIONS = ['expert_comptable', 'cabinet_gestion', 'cabinet_juridique_fiscal_comptable'] as const;

/** Partner-space tabs reserved to some professions (shared tabs: prestations, API, convention). Used by the real space and its test visit. */
export function professionTabs(profession: string): ('guichet' | 'clients' | 'rdv' | 'voyages')[] {
  const t: ('guichet' | 'clients' | 'rdv' | 'voyages')[] = [];
  if (profession === 'administration') t.push('guichet');
  if ((ADVISOR_PROFESSIONS as readonly string[]).includes(profession)) t.push('clients');
  if ((APPOINTMENT_PROFESSIONS as readonly string[]).includes(profession)) t.push('rdv');
  if (profession === TRAVEL_PROFESSION) t.push('voyages');
  return t;
}
export const MAX_ADVISORS_PER_BUSINESS = 3;

export type AdvisorCandidate = { status: string; profession: string; country: string } | null;

/** Retourne un message d'erreur, ou null si le partenaire peut recevoir l'accès. */
export function advisorError(candidate: AdvisorCandidate, businessCountry: string, currentAdvisors: number, alreadyMember: boolean): string | null {
  if (!candidate || candidate.status !== 'APPROVED') return 'Ce compte n’est pas un partenaire validé par Legalis Africa.';
  if (!(ADVISOR_PROFESSIONS as readonly string[]).includes(candidate.profession)) return 'L’accès multi-clients est réservé aux experts-comptables, aux cabinets de gestion agréés et aux cabinets juridiques, fiscaux et comptables.';
  if (candidate.country !== businessCountry) return 'Le partenaire doit exercer dans le pays de l’entreprise.';
  if (alreadyMember) return 'Ce partenaire a déjà accès à cette entreprise.';
  if (currentAdvisors >= MAX_ADVISORS_PER_BUSINESS) return `Maximum ${MAX_ADVISORS_PER_BUSINESS} partenaires par entreprise.`;
  return null;
}

export type PortfolioInput = { records: { kind: string; status: string }[]; journal: { status: string }[] };
export type PortfolioCounts = { openObligations: number; invoicesInReview: number; draftEntries: number; entriesInReview: number };

export function portfolioCounts(input: PortfolioInput): PortfolioCounts {
  return {
    openObligations: input.records.filter(r => r.kind === 'obligations' && r.status !== 'CLOSED').length,
    invoicesInReview: input.records.filter(r => r.kind === 'invoices' && r.status === 'IN_REVIEW').length,
    draftEntries: input.journal.filter(j => j.status === 'DRAFT').length,
    entriesInReview: input.journal.filter(j => j.status === 'IN_REVIEW').length,
  };
}
