// Guichet numérique V6.1 : rôles, permissions et périmètres (browser-safe, shared by screens, engine and tests).
// The agency head (holder of the partner agreement) is the national direction; agents get one role and, when
// the role needs it, one unit (region or site). Every check here is repeated by the engine for each request.
import { aidPolicyError, type AidPolicy } from './aid';

export const DESK_ROLES = ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR', 'INTAKE_AGENT', 'LEGAL_REVIEWER', 'FINANCE_OFFICER', 'AUDITOR'] as const;
export type InstitutionRole = (typeof DESK_ROLES)[number];
export const isInstitutionRole = (v: unknown): v is InstitutionRole => typeof v === 'string' && (DESK_ROLES as readonly string[]).includes(v);

export const ROLE_LABELS: Record<InstitutionRole | 'ENTREPRENEUR', string> = {
  NATIONAL_ADMIN: 'Direction nationale',
  REGIONAL_MANAGER: 'Responsable régional',
  SITE_MANAGER: 'Responsable de site',
  FIELD_SUPERVISOR: 'Superviseur terrain',
  INTAKE_AGENT: 'Agent d’accueil ou itinérant',
  LEGAL_REVIEWER: 'Contrôleur juridique',
  FINANCE_OFFICER: 'Agent financier',
  AUDITOR: 'Auditeur',
  ENTREPRENEUR: 'Entrepreneur bénéficiaire',
};
export const ROLE_HINTS: Record<InstitutionRole, string> = {
  NATIONAL_ADMIN: 'Voit tout le guichet et gère les régions, sites et campagnes.',
  REGIONAL_MANAGER: 'Voit et répartit les dossiers de sa région.',
  SITE_MANAGER: 'Voit et répartit les dossiers de son site ; peut enregistrer un paiement.',
  FIELD_SUPERVISOR: 'Suit et répartit les dossiers de sa zone.',
  INTAKE_AGENT: 'Recense les entrepreneurs et suit seulement ses propres dossiers.',
  LEGAL_REVIEWER: 'Contrôle les dossiers avant les actes à signer, jamais les siens.',
  FINANCE_OFFICER: 'Enregistre les paiements reçus avec leur reçu.',
  AUDITOR: 'Lit les dossiers, les chiffres et le journal, sans rien modifier.',
};

/** Which unit a role needs. OPTIONAL = none means the whole desk. */
export const ROLE_UNIT: Record<InstitutionRole, 'NONE' | 'REGION' | 'SITE' | 'REGION_OR_SITE' | 'OPTIONAL'> = {
  NATIONAL_ADMIN: 'NONE', REGIONAL_MANAGER: 'REGION', SITE_MANAGER: 'SITE', FIELD_SUPERVISOR: 'REGION_OR_SITE',
  INTAKE_AGENT: 'OPTIONAL', LEGAL_REVIEWER: 'OPTIONAL', FINANCE_OFFICER: 'OPTIONAL', AUDITOR: 'OPTIONAL',
};

export type DeskAction = 'census.create' | 'dossier.hold' | 'dossier.assign' | 'legal.review' | 'payment.record' | 'units.manage' | 'campaigns.manage' | 'stats.view' | 'export' | 'journal.view' | 'aid.propose' | 'aid.decide' | 'sharing.manage' | 'sharing.consent';
const CAN: Record<DeskAction, readonly InstitutionRole[]> = {
  'census.create': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR', 'INTAKE_AGENT'],
  'dossier.hold': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR', 'INTAKE_AGENT'],
  'dossier.assign': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR'],
  'legal.review': ['LEGAL_REVIEWER'],
  'payment.record': ['NATIONAL_ADMIN', 'SITE_MANAGER', 'FINANCE_OFFICER'],
  'units.manage': ['NATIONAL_ADMIN'],
  'campaigns.manage': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER'],
  'stats.view': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR', 'FINANCE_OFFICER', 'AUDITOR', 'LEGAL_REVIEWER'],
  'export': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'AUDITOR'],
  'journal.view': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR', 'AUDITOR', 'LEGAL_REVIEWER'],
  // Aide aux bénéficiaires : l'agent qui recense peut proposer ; seuls des décideurs valident, jamais leur propre proposition.
  'aid.propose': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR', 'INTAKE_AGENT', 'FINANCE_OFFICER'],
  'aid.decide': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FINANCE_OFFICER'],
  // Partage de données des campagnes : la direction propose les accords et remet les fichiers ; ceux qui rencontrent
  // les entrepreneurs notent leur « oui » (ou son retrait). Legalis Africa valide les accords.
  'sharing.manage': ['NATIONAL_ADMIN'],
  'sharing.consent': ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR', 'INTAKE_AGENT'],
};
export const deskCan = (role: InstitutionRole, action: DeskAction) => CAN[action].includes(role);
export const deskActions = (role: InstitutionRole) => (Object.keys(CAN) as DeskAction[]).filter(a => deskCan(role, a));

export type UnitKind = 'REGION' | 'SITE' | 'CAMPAIGN' | 'TEAM' | 'COHORT';
/** Units that give a scope (what a member sees). Campaigns, teams and cohorts only organise the work. */
export const isScopeUnit = (kind: UnitKind) => kind === 'REGION' || kind === 'SITE';
export type Unit = { id: string; kind: UnitKind; parentId: string | null; name: string; active: boolean };

/** First error of a role + unit choice, or ''. `unit` is the chosen unit (already loaded from the same desk). */
export function roleUnitError(role: unknown, unit: Pick<Unit, 'kind' | 'active'> | null): string {
  if (!isInstitutionRole(role)) return 'Choisis le rôle de cette personne.';
  const need = ROLE_UNIT[role];
  if (unit && !unit.active) return 'Cette région ou ce site est archivé.';
  if (unit && !isScopeUnit(unit.kind)) return 'Une campagne, une équipe ou un groupe ne sert pas de périmètre : choisis une région ou un site.';
  if (need === 'NONE' && unit) return 'La direction nationale voit tout le guichet : ne choisis ni région ni site.';
  if (need === 'REGION' && unit?.kind !== 'REGION') return 'Choisis la région de ce responsable.';
  if (need === 'SITE' && unit?.kind !== 'SITE') return 'Choisis le site de ce responsable.';
  if (need === 'REGION_OR_SITE' && !unit) return 'Choisis la région ou le site de ce superviseur.';
  return '';
}

export type Scope = { kind: 'ALL' } | { kind: 'REGION'; id: string } | { kind: 'SITE'; id: string } | { kind: 'OWN'; userId: string };
/** What a member sees: the intake agent only their own dossiers, the others their unit (or the whole desk). */
export function scopeFor(m: { role: InstitutionRole; userId: string; unit: Pick<Unit, 'id' | 'kind'> | null }): Scope {
  if (m.role === 'INTAKE_AGENT') return { kind: 'OWN', userId: m.userId };
  if (m.role === 'NATIONAL_ADMIN') return { kind: 'ALL' };
  // A manager or supervisor without a region/site never falls back to the whole desk: only their own dossiers.
  if (!m.unit) return ROLE_UNIT[m.role] === 'OPTIONAL' ? { kind: 'ALL' } : { kind: 'OWN', userId: m.userId };
  return m.unit.kind === 'SITE' ? { kind: 'SITE', id: m.unit.id } : { kind: 'REGION', id: m.unit.id };
}
export function inScope(scope: Scope, row: { regionId: string | null; siteId: string | null; agentUserId: string }): boolean {
  if (scope.kind === 'ALL') return true;
  if (scope.kind === 'OWN') return row.agentUserId === scope.userId;
  return scope.kind === 'SITE' ? row.siteId === scope.id : row.regionId === scope.id;
}
/** Region and site a new census inherits from the agent's unit (a site belongs to its region). */
export function placeFromUnit(unit: Pick<Unit, 'id' | 'kind' | 'parentId'> | null): { regionId: string | null; siteId: string | null } {
  if (!unit) return { regionId: null, siteId: null };
  if (unit.kind === 'SITE') return { regionId: unit.parentId, siteId: unit.id };
  if (unit.kind === 'REGION') return { regionId: unit.id, siteId: null };
  return { regionId: null, siteId: null };
}
/** A dossier can be given to a member who may hold dossiers and whose own scope covers it. */
export function canReceive(target: { role: InstitutionRole; unit: Pick<Unit, 'id' | 'kind'> | null }, row: { regionId: string | null; siteId: string | null }): boolean {
  if (!deskCan(target.role, 'dossier.hold')) return false;
  if (!target.unit || target.role === 'NATIONAL_ADMIN') return true;
  return target.unit.kind === 'SITE' ? row.siteId === target.unit.id : row.regionId === target.unit.id;
}

export function unitError(v: { kind: unknown; name: unknown; parent: Pick<Unit, 'kind' | 'active'> | null }): string {
  if (v.kind !== 'REGION' && v.kind !== 'SITE' && v.kind !== 'CAMPAIGN' && v.kind !== 'TEAM' && v.kind !== 'COHORT') return 'Choisis le type : région, site, campagne, équipe ou groupe.';
  if (typeof v.name !== 'string' || v.name.trim().length < 2 || v.name.trim().length > 120) return 'Écris un nom de 2 à 120 caractères.';
  if (v.parent && !v.parent.active) return 'Le rattachement choisi est archivé.';
  if (v.kind === 'REGION' && v.parent) return 'Une région n’est rattachée à rien.';
  if (v.kind === 'SITE' && v.parent?.kind !== 'REGION') return 'Choisis la région de ce site.';
  if (v.kind === 'CAMPAIGN' && v.parent && !isScopeUnit(v.parent.kind)) return 'Une campagne se rattache à une région, à un site ou à tout le guichet.';
  if (v.kind === 'TEAM' && v.parent && !isScopeUnit(v.parent.kind)) return 'Une équipe se rattache à une région, à un site ou à tout le guichet.';
  if (v.kind === 'COHORT' && v.parent?.kind !== 'CAMPAIGN') return 'Choisis la campagne de ce groupe de bénéficiaires.';
  return '';
}

export type CampaignDetails = { territory?: string; lead?: string; partner?: string; startOn?: string; endOn?: string; target?: number; funding?: string; eligibility?: string; aid?: AidPolicy };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function campaignDetailsError(d: CampaignDetails): string {
  for (const k of ['territory', 'lead', 'partner', 'funding', 'eligibility'] as const) if (d[k] !== undefined && (typeof d[k] !== 'string' || d[k]!.length > 400)) return 'Une information de la campagne est trop longue (400 caractères maximum).';
  if (d.startOn && !DAY.test(d.startOn)) return 'Date de début invalide.';
  if (d.endOn && !DAY.test(d.endOn)) return 'Date de fin invalide.';
  if (d.startOn && d.endOn && d.endOn < d.startOn) return 'La campagne doit finir après son début.';
  if (d.target !== undefined && (!Number.isInteger(d.target) || d.target < 0 || d.target > 1_000_000)) return 'L’objectif doit être un nombre entier d’entrepreneurs.';
  return aidPolicyError(d.aid);
}

/** A beneficiary group belongs to one campaign: a census or an import in a group is always in that group's campaign. */
export function cohortError(cohort: Pick<Unit, 'kind' | 'active' | 'parentId'> | null, campaignId: string | null): string {
  if (!cohort || cohort.kind !== 'COHORT') return 'Ce groupe de bénéficiaires n’existe pas.';
  if (!cohort.active) return 'Ce groupe de bénéficiaires est archivé.';
  if (campaignId && cohort.parentId !== campaignId) return 'Ce groupe appartient à une autre campagne.';
  return '';
}

/** An agent's team must be active and inside the agent's region or site (a regional team for a site agent of that region is fine). */
export function teamError(team: Pick<Unit, 'kind' | 'active' | 'parentId'> | null, agentUnit: Pick<Unit, 'id' | 'kind' | 'parentId'> | null, units: readonly Pick<Unit, 'id' | 'parentId'>[]): string {
  if (!team || team.kind !== 'TEAM') return 'Cette équipe n’existe pas.';
  if (!team.active) return 'Cette équipe est archivée.';
  if (!team.parentId || !agentUnit) return '';
  const teamRegion = units.find(u => u.id === team.parentId)?.parentId ?? team.parentId;
  const agentRegion = agentUnit.kind === 'SITE' ? agentUnit.parentId : agentUnit.id;
  if (team.parentId === agentUnit.id || team.parentId === agentRegion || (agentUnit.kind === 'REGION' && teamRegion === agentUnit.id)) return '';
  return 'Cette équipe est rattachée à une autre région ou à un autre site que cet agent.';
}
