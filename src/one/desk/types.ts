// Guichet numérique V6.1 : formes des réponses du moteur utilisées par les écrans du guichet (browser-safe).
import { userErrorText } from '../userError';
import type { DeskAction, InstitutionRole, Unit, CampaignDetails } from './roles';
import type { FlowAction, FlowStatus, Blocker } from './flow';
import type { Orientation, Situation, OrientationPath } from './census';
import type { PayMode, TariffLine } from './tariff';
import type { DeskIndicators } from './stats';
import type { FollowupItem, Risk } from './followup';
import type { AidAction, AidCondition, AidPolicy } from './aid';
import type { AgreementState, ShareField } from './sharing';

export type DeskProfile = { role: InstitutionRole; roleLabel: string; isHead: boolean; unit: Unit | null; actions: DeskAction[]; scope: 'ALL' | 'REGION' | 'SITE' | 'OWN'; desk: { organization: string; country: string; profession: string; name: string } };
export type UnitRow = Unit & { details: CampaignDetails; createdAt: string };
export type MemberRow = { userId: string; name: string; role: InstitutionRole; unitId: string | null; teamId?: string | null; roleLabel: string; canHold: boolean };
export type CensusItem = {
  id: string; reference: string; name: string; usualName: string; commune: string; city: string; sector: string; trade: string; status: FlowStatus; statusAt: string;
  abandoned: boolean; duplicateOf: string | null; duplicateSuspects: number; agentName: string; mine: boolean; regionId: string | null; siteId: string | null; campaignId: string | null; cohortId?: string | null; createdAt: string; late: boolean; risks: Risk[];
};
export type CensusPage = { page: number; pageSize: number; total: number; counters: Record<string, number>; items: CensusItem[] };
/** `hidden` : doublons possibles hors du périmètre de l'agent (aucun détail transmis). */
export type DuplicateCandidate = { id: string; reference: string; name: string; commune: string; status: FlowStatus; reasons: ('PHONE' | 'NAME')[]; hidden?: number };
export type CensusCreateResult = { created: CensusItem | null; duplicates: DuplicateCandidate[]; replayed: boolean };
export type Charge = { id: string; type: string; label: string; payer: 'ENTREPRENEUR' | 'AGENCY'; amount: number; status: 'DUE' | 'PAID' | 'WAIVED'; receiptReference: string | null; settlementReference: string | null; paidAt: string | null; tariffVersion: number | null };
export type CensusDetail = CensusItem & {
  firstName: string; lastName: string; phone: string | null; regionLabel: string; district: string; location: string; language: string; channel: string;
  startedOn: string; existing: boolean; workers: number; partners: 'ALONE' | 'SEVERAL'; revenueBand: string | null; hasRccm: boolean; hasDfe: boolean; otherProof: string;
  needsLicense: boolean; need: string; infoGivenAt: string | null; legalBasis: string; mandateAt: string | null; mandateReference: string | null;
  proposedSituation: Situation; situation: Situation | null; situationNote: string | null; diagnosedAt: string | null;
  path: OrientationPath | null; pathLabel: string | null; form: string | null; orientationValidatedAt: string | null; orientation: Orientation;
  instructionAt: string | null; complementRequestedAt: string | null; complementNote: string | null; complementResolvedAt: string | null;
  refusalAt: string | null; refusalNote: string | null; deliveredAt: string | null; followupStartedAt: string | null; abandonedAt: string | null; abandonReason: string | null;
  milestones: Record<string, string>; blockers: Blocker[]; country: string;
  dossier: { id: string; businessId: string; recordId: string | null; recordStatus: string | null; signedScanAt: string | null; claimedAt: string | null; handoverExpiresAt: string | null; reviewNote: string | null; reviewType: string | null } | null;
  charges: Charge[];
  aid?: AidView | null;
  sharing?: SharingView | null;
  followup: FollowupItem[];
  can: { holder: boolean; supervise: boolean; review: boolean; pay: boolean; actions: FlowAction[] };
  events: { id: string; action: string; from: string | null; to: string | null; note: string | null; by: string; createdAt: string }[];
};
export type AidView = {
  campaign: { id: string; name: string; active: boolean }; policy: AidPolicy; version: string;
  checks: { id: AidCondition; text: string }[]; estimate: number; withoutAid: number; usage: { places: number; budget: number };
  state: AidAction | 'NONE'; stateLabel: string; covered: number; opened: boolean;
  history: { id: string; action: AidAction; label: string; by: string; amount: number; note: string | null; at: string }[];
  can: { propose: boolean; decide: boolean; withdraw: boolean };
};
export type SharingConsentItem = { id: string; recipientName: string; purposeLabel: string; fieldLabels: string[]; endsOn: string; state: AgreementState; stateLabel: string; text: string; granted: boolean; at: string | null; can: { grant: boolean; withdraw: boolean } };
export type SharingView = { items: SharingConsentItem[]; neverShared: string };
export type SharingAgreement = {
  id: string; campaignId: string; recipientName: string; recipientKind: string; recipientKindLabel: string; purpose: string; purposeLabel: string; level: 'AGGREGATE' | 'INDIVIDUAL'; levelLabel: string;
  fields: ShareField[]; fieldLabels: string[]; startsOn: string; endsOn: string; reference: string; note: string | null; status: string; state: AgreementState; stateLabel: string;
  proposedAt: string; decidedAt: string | null; decisionNote: string | null; revokedAt: string | null; revokeReason: string | null; yes: number | null; exports: number; lastExportAt?: string | null;
};
export type SharingList = { canManage: boolean; neverShared: string; items: SharingAgreement[] };
export type AidUsage = { campaignId: string; places: number; budget: number };
export type ReviewView = { recordStatus: string | null; fields: Record<string, unknown>; idDocumentId: string | null; automatic: { label: string; ok: boolean }[]; documents: { id: string; name: string; category: string; createdAt: string }[] };
export type TariffItem = { id: string; version: number; mode: PayMode; lines: TariffLine[]; note: string | null; status: 'PROPOSED' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN' | 'SUPERSEDED'; proposedAt: string; decidedAt: string | null; decisionNote: string | null };
export type TariffsView = { effective: { mode: PayMode; lines: TariffLine[]; version: number | null }; items: TariffItem[]; canPropose: boolean };
export type StatsView = { indicators: DeskIndicators; names: { units: Record<string, string>; agents: Record<string, string> }; generatedAt: string };

export const day = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
/** Message shown at the desk: never raw technical text (shared rule in userError.ts). */
export const errorText = (e: unknown, fallback: string) => userErrorText(e, fallback);
/** Saves a CSV text returned by the engine as a file (nothing is kept in the browser). */
export function saveCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
