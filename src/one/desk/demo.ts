// Guichet numérique — visite en mode test pour l'équipe Legalis Africa (back-office). Browser-only fixtures built
// with the same pure rules as the engine (flow, stats, orientation, follow-up, tariff). Nothing reaches the server:
// every read of the desk is answered here, and every write is refused with a « Mode test » message.
import { ApiRequestError } from '../api';
import { L } from '../appI18n';
import '../v5/digitalTerms';
import { FLOW, flowActionAllowed, isLate, type FlowAction, type FlowStatus } from './flow';
import { deskActions, deskCan, ROLE_LABELS, type InstitutionRole } from './roles';
import { orientationFor, proposeSituation, PATH_LABELS, type OrientationPath, type Situation } from './census';
import { followupPlan, riskAlerts } from './followup';
import { deskIndicators, indicatorRows, type StatRow } from './stats';
import { chargesFor, defaultTariff, tariffTotals } from './tariff';
import { AID_STATE_LABEL, AID_VERSION, aidCoverage, applyAid, conditionCheck, type AidAction, type AidPolicy } from './aid';
import type { AidView, SharingAgreement, SharingList, SharingView } from './types';
import { LEVEL_LABEL, NEVER_SHARED, PURPOSE_LABEL, RECIPIENT_KIND_LABEL, SHARE_FIELD_LABEL, STATE_LABEL, agreementState, aggregateTable, consentText, individualTable, type AgreementStatus, type Level, type Purpose, type RecipientKind, type ShareField } from './sharing';
import { SECTORS } from './census';
import { flowLabel } from './flow';

const DEMO_AID: AidPolicy = { mode: 'PERCENT', percent: 50, places: 200, budget: 2_000_000, funder: 'Programme d’appui (exemple)', conditions: ['TERRITORY', 'NOT_REGISTERED', 'SMALL_REVENUE'], revenueCap: 10_000_000 };
const DEMO_AID_USED = { places: 3, budget: 30_000 };
/** Example data-sharing agreements of the example campaign (one per level, one awaiting validation). */
function demoAgreement(id: string, recipientName: string, kind: RecipientKind, purpose: Purpose, level: Level, fields: ShareField[], status: AgreementStatus, yes: number | null, exports: number): SharingAgreement {
  const startsOn = new Date(Date.now() - 20 * 86_400_000).toISOString().slice(0, 10), endsOn = new Date(Date.now() + 345 * 86_400_000).toISOString().slice(0, 10);
  const state = agreementState({ status, startsOn, endsOn });
  return { id, campaignId: 'demo-c-adjame', recipientName, recipientKind: kind, recipientKindLabel: RECIPIENT_KIND_LABEL[kind], purpose, purposeLabel: PURPOSE_LABEL[purpose], level, levelLabel: LEVEL_LABEL[level], fields, fieldLabels: fields.map(f => SHARE_FIELD_LABEL[f]), startsOn, endsOn, reference: `CONV-TEST-${id.slice(-1)}`, note: null, status, state, stateLabel: STATE_LABEL[state], proposedAt: new Date(Date.now() - 25 * 86_400_000).toISOString(), decidedAt: status === 'APPROVED' ? new Date(Date.now() - 21 * 86_400_000).toISOString() : null, decisionNote: status === 'APPROVED' ? 'Convention vérifiée (exemple)' : null, revokedAt: null, revokeReason: null, yes, exports };
}
const DEMO_AGREEMENTS: SharingAgreement[] = [
  demoAgreement('demo-share-1', 'Programme d’appui (exemple)', 'PROGRAMME', 'FOLLOWUP', 'AGGREGATE', [], 'APPROVED', null, 2),
  demoAgreement('demo-share-2', 'Banque partenaire (exemple)', 'FUNDER', 'FUNDING', 'INDIVIDUAL', ['NAME', 'ACTIVITY', 'STEP'], 'APPROVED', 2, 1),
  demoAgreement('demo-share-3', 'Fonds régional (exemple)', 'FUNDER', 'EVALUATION', 'INDIVIDUAL', ['PLACE', 'AID'], 'PROPOSED', 0, 0),
];
function demoSharing(n: number): SharingView {
  const a = DEMO_AGREEMENTS[1]!;
  const granted = n % 2 === 0;
  return { neverShared: NEVER_SHARED, items: [{ id: a.id, recipientName: a.recipientName, purposeLabel: a.purposeLabel, fieldLabels: a.fieldLabels, endsOn: a.endsOn, state: a.state, stateLabel: a.stateLabel, text: consentText({ recipientName: a.recipientName, purpose: a.purpose as Purpose, fields: a.fields, endsOn: a.endsOn }, 'GUDE-PME (exemple)'), granted, at: granted ? new Date(Date.now() - 3 * 86_400_000).toISOString() : null, can: { grant: !granted && deskCan(demoRole, 'sharing.consent'), withdraw: granted && deskCan(demoRole, 'sharing.consent') } }] };
}
import type { CensusDetail, CensusItem, CensusPage, Charge, DeskProfile, MemberRow, ReviewView, StatsView, TariffsView, UnitRow } from './types';

export const DEMO_ROLES: InstitutionRole[] = ['NATIONAL_ADMIN', 'INTAKE_AGENT', 'LEGAL_REVIEWER', 'FINANCE_OFFICER', 'AUDITOR'];
export const DEMO_REFUSED = 'Mode test : rien n’est enregistré. Cette action marche seulement dans un vrai guichet.';
export const DEMO_USER_ID = 'demo-desk-visitor';
const ORG = 'GUDE-PME (exemple)';
const DAY = 86_400_000;

type Spec = { n: number; first: string; last: string; usual: string; trade: string; sector: string; commune: string; city: string; status: FlowStatus; days: number; agent: 'awa' | 'koffi'; site: 'plateau' | 'yopougon' | 'bouake'; campaign?: boolean; existing: boolean; workers: number; abandoned?: boolean; phone?: boolean };
const SPECS: Spec[] = [
  { n: 1, first: 'Adjoua', last: 'Kouamé', usual: 'Maquis Chez Adjoua', trade: 'Restauration', sector: 'FOOD', commune: 'Yopougon', city: 'Abidjan', status: 'RECENSE', days: 1, agent: 'awa', site: 'yopougon', campaign: true, existing: true, workers: 2, phone: true },
  { n: 2, first: 'Moussa', last: 'Traoré', usual: 'Moussa Couture', trade: 'Couture', sector: 'FASHION', commune: 'Adjamé', city: 'Abidjan', status: 'DIAGNOSTIC', days: 3, agent: 'awa', site: 'plateau', campaign: true, existing: true, workers: 4, phone: true },
  { n: 3, first: 'Fatou', last: 'Koné', usual: 'Beauté Fatou', trade: 'Coiffure', sector: 'BEAUTY', commune: 'Plateau', city: 'Abidjan', status: 'ORIENTATION_VALIDEE', days: 2, agent: 'koffi', site: 'plateau', existing: true, workers: 3, phone: true },
  { n: 4, first: 'Yao', last: 'N’Guessan', usual: 'Yao Menuiserie', trade: 'Menuiserie', sector: 'CRAFT', commune: 'Yopougon', city: 'Abidjan', status: 'PIECES_MANQUANTES', days: 16, agent: 'awa', site: 'yopougon', existing: true, workers: 6, phone: true },
  { n: 5, first: 'Aminata', last: 'Diabaté', usual: 'Ami Distribution', trade: 'Commerce de vivriers', sector: 'COMMERCE', commune: 'Treichville', city: 'Abidjan', status: 'CONTROLE_JURIDIQUE', days: 1, agent: 'awa', site: 'plateau', campaign: true, existing: true, workers: 8, phone: true },
  { n: 6, first: 'Konan', last: 'Brou', usual: 'Brou Transport', trade: 'Livraison à moto', sector: 'TRANSPORT', commune: 'Bouaké centre', city: 'Bouaké', status: 'ACTES_A_SIGNER', days: 9, agent: 'koffi', site: 'bouake', existing: true, workers: 5, phone: true },
  { n: 7, first: 'Mariam', last: 'Ouattara', usual: 'Mariam Agro', trade: 'Transformation de manioc', sector: 'AGRI', commune: 'Bouaké centre', city: 'Bouaké', status: 'EN_INSTRUCTION', days: 4, agent: 'koffi', site: 'bouake', existing: true, workers: 12, phone: true },
  { n: 8, first: 'Serge', last: 'Kouassi', usual: 'SK Bâtiment', trade: 'Maçonnerie', sector: 'BUILDING', commune: 'Cocody', city: 'Abidjan', status: 'IMMATRICULATION_CONFIRMEE', days: 2, agent: 'awa', site: 'plateau', existing: true, workers: 9, phone: true },
  { n: 9, first: 'Rokia', last: 'Sangaré', usual: 'Rokia Pâtisserie', trade: 'Pâtisserie', sector: 'FOOD', commune: 'Marcory', city: 'Abidjan', status: 'ACCOMPAGNEMENT_ACTIF', days: 40, agent: 'awa', site: 'plateau', campaign: true, existing: true, workers: 3, phone: true },
  { n: 10, first: 'Ibrahim', last: 'Coulibaly', usual: 'Ibra Téléphonie', trade: 'Vente de téléphones', sector: 'COMMERCE', commune: 'Adjamé', city: 'Abidjan', status: 'PIECES_MANQUANTES', days: 21, agent: 'koffi', site: 'plateau', existing: true, workers: 1, abandoned: true },
];

const UNITS: UnitRow[] = [
  { id: 'demo-r-abj', kind: 'REGION', parentId: null, name: 'Région d’Abidjan', active: true, details: {}, createdAt: '2026-10-01T08:00:00.000Z' },
  { id: 'demo-r-gbe', kind: 'REGION', parentId: null, name: 'Région du Gbêkê', active: true, details: {}, createdAt: '2026-10-01T08:00:00.000Z' },
  { id: 'demo-s-plateau', kind: 'SITE', parentId: 'demo-r-abj', name: 'Guichet du Plateau', active: true, details: {}, createdAt: '2026-10-01T08:00:00.000Z' },
  { id: 'demo-s-yopougon', kind: 'SITE', parentId: 'demo-r-abj', name: 'Antenne de Yopougon', active: true, details: {}, createdAt: '2026-10-02T08:00:00.000Z' },
  { id: 'demo-s-bouake', kind: 'SITE', parentId: 'demo-r-gbe', name: 'Antenne de Bouaké', active: true, details: {}, createdAt: '2026-10-03T08:00:00.000Z' },
  { id: 'demo-c-adjame', kind: 'CAMPAIGN', parentId: 'demo-r-abj', name: 'Campagne commerçants d’Abidjan', active: true, details: { territory: 'Adjamé, Treichville, Yopougon', lead: 'Direction nationale', startOn: '2026-11-01', endOn: '2026-12-31', target: 500, funding: 'Exemple : financement mixte', eligibility: 'Activités informelles de moins de 10 personnes', aid: DEMO_AID }, createdAt: '2026-10-20T08:00:00.000Z' },
  { id: 'demo-t-marches', kind: 'TEAM', parentId: 'demo-r-abj', name: 'Équipe des marchés d’Abidjan', active: true, details: {}, createdAt: '2026-10-04T08:00:00.000Z' },
  { id: 'demo-g-adjame', kind: 'COHORT', parentId: 'demo-c-adjame', name: 'Groupe du marché d’Adjamé', active: true, details: {}, createdAt: '2026-11-01T08:00:00.000Z' },
];
const SITE_ID = { plateau: 'demo-s-plateau', yopougon: 'demo-s-yopougon', bouake: 'demo-s-bouake' } as const;
const REGION_OF = { plateau: 'demo-r-abj', yopougon: 'demo-r-abj', bouake: 'demo-r-gbe' } as const;
const AGENTS = { awa: { id: 'demo-u-awa', name: 'Awa Bamba' }, koffi: { id: 'demo-u-koffi', name: 'Koffi Yao' } } as const;
const RECORD_STATUS: Partial<Record<FlowStatus, string>> = { PIECES_MANQUANTES: 'DRAFT', DOSSIER_COMPLET: 'DRAFT', CONTROLE_JURIDIQUE: 'IN_REVIEW', ACTES_A_SIGNER: 'APPROVED', PRET_A_DEPOT: 'APPROVED', TRANSMIS: 'DEPOSIT_REPORTED', EN_INSTRUCTION: 'DEPOSIT_REPORTED', IMMATRICULATION_CONFIRMEE: 'OFFICIAL_PROOF_RECORDED', DOCUMENTS_REMIS: 'OFFICIAL_PROOF_RECORDED', ACCOMPAGNEMENT_ACTIF: 'OFFICIAL_PROOF_RECORDED' };
const order = (s: FlowStatus) => FLOW.findIndex(f => f.id === s);
let demoRole: InstitutionRole = 'NATIONAL_ADMIN';
/** Campaign aid of an example file: proposed by the agent who follows it, validated by another person. */
function demoAid(state: AidAction | 'NONE', opened: boolean, agent: { id: string; name: string }, covered: number, mine: boolean, at: string): AidView {
  const history: AidView['history'] = [];
  if (state !== 'NONE') history.push({ id: `${agent.id}-p-${at}`, action: 'PROPOSED', label: AID_STATE_LABEL.PROPOSED, by: agent.name, amount: covered, note: null, at });
  if (state === 'VALIDATED') history.push({ id: `${agent.id}-v-${at}`, action: 'VALIDATED', label: AID_STATE_LABEL.VALIDATED, by: 'Direction nationale (exemple)', amount: covered, note: null, at });
  const decide = deskCan(demoRole, 'aid.decide') && !opened;
  return {
    campaign: { id: 'demo-c-adjame', name: 'Campagne commerçants d’Abidjan', active: true }, policy: DEMO_AID, version: AID_VERSION,
    checks: (DEMO_AID.conditions ?? []).map(c => ({ id: c, text: conditionCheck(c, DEMO_AID, 'Adjamé, Treichville, Yopougon') })),
    estimate: covered, withoutAid: tariffTotals(defaultTariff()).entrepreneur, usage: DEMO_AID_USED, state, stateLabel: AID_STATE_LABEL[state], covered: state === 'NONE' ? 0 : covered, opened, history,
    can: { propose: state === 'NONE' && !opened && deskCan(demoRole, 'aid.propose'), decide: decide && state === 'PROPOSED' && !mine, withdraw: decide && (state === 'PROPOSED' || state === 'VALIDATED') },
  };
}

/** Everything the visit shows, rebuilt for the chosen role (a fixed reference date keeps it reproducible per day). */
export function demoDesk(role: InstitutionRole, now = Date.now()) {
  demoRole = role;
  const iso = (t: number) => new Date(t).toISOString();
  const viewer = role === 'INTAKE_AGENT' ? AGENTS.awa.id : DEMO_USER_ID;
  const viewerName = role === 'INTAKE_AGENT' ? AGENTS.awa.name : 'Visite de l’équipe Legalis Africa';
  const head = role === 'NATIONAL_ADMIN';
  const profile: DeskProfile = { role, roleLabel: ROLE_LABELS[role], isHead: head, unit: null, actions: deskActions(role), scope: role === 'INTAKE_AGENT' ? 'OWN' : 'ALL', desk: { organization: ORG, country: 'CI', profession: 'gude_pme', name: viewerName } };

  const details: CensusDetail[] = SPECS.map(s => {
    const statusAt = now - s.days * DAY;
    const created = statusAt - (order(s.status) * 2 + 1) * DAY;
    const milestones: Record<string, string> = {};
    const steps = FLOW.filter(f => !['COMPLEMENT_DEMANDE', 'REFUS_OFFICIEL'].includes(f.id) && order(f.id) <= order(s.status));
    steps.forEach((f, k) => { milestones[f.id] = iso(created + (k === steps.length - 1 ? statusAt - created : Math.round(((statusAt - created) * k) / Math.max(1, steps.length - 1)))); });
    const activity = { trade: s.trade, sector: s.sector, existing: s.existing, workers: s.workers, partners: 'ALONE', revenueBand: 'SMALL', hasRccm: false, hasDfe: false, needsLicense: false };
    const proposed: Situation = proposeSituation(activity, true);
    const diagnosed = order(s.status) >= order('DIAGNOSTIC');
    const oriented = order(s.status) >= order('ORIENTATION_VALIDEE');
    const opened = order(s.status) >= order('DOSSIER_OUVERT');
    const recordStatus = RECORD_STATUS[s.status] ?? null;
    const paid = order(s.status) >= order('TRANSMIS');
    const aidCovered = s.campaign ? aidCoverage(DEMO_AID, tariffTotals(defaultTariff()).entrepreneur) : 0;
    const charges: Charge[] = opened ? (s.campaign ? applyAid(chargesFor(defaultTariff()), aidCovered) : chargesFor(defaultTariff())).map((c, k) => ({ id: `demo-ch-${s.n}-${k}`, type: c.type, label: 'Honoraires Sankofa One', payer: c.payer, amount: c.amount, status: paid ? 'PAID' : c.status, receiptReference: paid ? `REC-TEST-${s.n}` : null, settlementReference: null, paidAt: paid ? milestones['PRET_A_DEPOT'] ?? iso(statusAt) : null, tariffVersion: null })) : [];
    const due = charges.filter(c => c.payer === 'ENTREPRENEUR' && c.status === 'DUE').reduce((a, c) => a + c.amount, 0);
    const followupStartedAt = s.status === 'ACCOMPAGNEMENT_ACTIF' ? iso(statusAt) : null;
    const followup = followupPlan(followupStartedAt, followupStartedAt ? { D7: iso(statusAt + 7 * DAY) } : {}, now);
    const abandonedAt = s.abandoned ? iso(now - 2 * DAY) : null;
    const phone = s.phone ? `+225 00 00 00 00 ${String(s.n).padStart(2, '0')}` : null;
    const path: OrientationPath | null = oriented ? 'FORMALIZE' : null;
    const agent = AGENTS[s.agent];
    const mine = agent.id === viewer;
    const status = s.status;
    const blockers = status === 'ACTES_A_SIGNER' ? (['SIGNATURE', 'PAYMENT'] as const).slice() : [];
    const late = isLate({ status, statusAt: iso(statusAt), abandonedAt, path }, now);
    const risks = riskAlerts({ status, statusAt: iso(statusAt), createdAt: iso(created), abandonedAt, phone, complementRequestedAt: null, entrepreneurDue: due, path, followupLate: followup.filter(f => f.state === 'LATE').length }, now);
    const holder = mine || (head && deskCan(role, 'dossier.hold'));
    const actions = (['diagnose', 'orient', 'open', 'instruction', 'complement', 'complement-resolved', 'refusal', 'delivered', 'followup', 'abandon', 'resume'] as FlowAction[]).filter(a => holder && flowActionAllowed(a, status, Boolean(abandonedAt), path));
    return {
      id: `demo-census-${s.n}`, reference: `TEST-CI-${String(s.n).padStart(4, '0')}`, name: `${s.first} ${s.last}`, usualName: s.usual, commune: s.commune, city: s.city, sector: s.sector, trade: s.trade,
      status, statusAt: iso(statusAt), abandoned: Boolean(abandonedAt), duplicateOf: null, duplicateSuspects: s.n === 2 ? 1 : 0, agentName: agent.name, mine,
      regionId: REGION_OF[s.site], siteId: SITE_ID[s.site], campaignId: s.campaign ? 'demo-c-adjame' : null, createdAt: iso(created), late, risks,
      firstName: s.first, lastName: s.last, phone, regionLabel: s.city === 'Bouaké' ? 'Gbêkê' : 'Abidjan', district: '', location: 'Marché (exemple)', language: 'fr', channel: s.campaign ? 'CAMPAIGN' : 'DESK',
      startedOn: '2022-03-01', existing: s.existing, workers: s.workers, partners: 'ALONE', revenueBand: 'SMALL', hasRccm: false, hasDfe: false, otherProof: '', needsLicense: false, need: 'FORMALIZATION',
      infoGivenAt: iso(created), legalBasis: 'Mandat de l’entrepreneur (exemple)', mandateAt: iso(created), mandateReference: `MANDAT-TEST-${s.n}`,
      proposedSituation: proposed, situation: diagnosed ? proposed : null, situationNote: null, diagnosedAt: diagnosed ? milestones['DIAGNOSTIC'] ?? null : null,
      path, pathLabel: path ? PATH_LABELS[path] : null, form: oriented ? 'SARLU' : null, orientationValidatedAt: oriented ? milestones['ORIENTATION_VALIDEE'] ?? null : null,
      orientation: orientationFor(proposed, activity, { code: 'CI', ohada: true, authority: 'GUDE-PME' }),
      instructionAt: status === 'EN_INSTRUCTION' ? iso(statusAt) : null, complementRequestedAt: null, complementNote: null, complementResolvedAt: null,
      refusalAt: null, refusalNote: null, deliveredAt: order(status) >= order('DOCUMENTS_REMIS') ? iso(statusAt) : null, followupStartedAt, abandonedAt, abandonReason: abandonedAt ? 'NO_CONTACT' : null,
      milestones, blockers, country: 'CI',
      dossier: opened ? { id: `demo-dossier-${s.n}`, businessId: `demo-biz-${s.n}`, recordId: `demo-rec-${s.n}`, recordStatus, signedScanAt: order(status) >= order('PRET_A_DEPOT') ? milestones['ACTES_A_SIGNER'] ?? null : null, claimedAt: status === 'ACCOMPAGNEMENT_ACTIF' ? iso(statusAt - DAY) : null, handoverExpiresAt: null, reviewNote: null, reviewType: null } : null,
      charges, followup,
      sharing: s.campaign ? demoSharing(s.n) : null,
      aid: s.campaign ? demoAid(opened ? 'VALIDATED' : order(s.status) >= order('DIAGNOSTIC') ? 'PROPOSED' : 'NONE', opened, agent, aidCovered, mine, iso(created)) : null,
      can: { holder, supervise: deskCan(role, 'dossier.assign'), review: deskCan(role, 'legal.review') && status === 'CONTROLE_JURIDIQUE' && !mine, pay: deskCan(role, 'payment.record'), actions },
      events: [
        { id: `demo-ev-${s.n}-1`, action: 'CENSUS_CREATED', from: null, to: 'RECENSE', note: null, by: agent.name, createdAt: iso(created) },
        ...(order(status) > 0 ? [{ id: `demo-ev-${s.n}-2`, action: 'STATUS', from: null, to: status, note: null, by: agent.name, createdAt: iso(statusAt) }] : []),
      ],
    } satisfies CensusDetail;
  });
  const visible = details.filter(d => profile.scope !== 'OWN' || d.mine);
  const item = (d: CensusDetail): CensusItem => ({ id: d.id, reference: d.reference, name: d.name, usualName: d.usualName, commune: d.commune, city: d.city, sector: d.sector, trade: d.trade, status: d.status, statusAt: d.statusAt, abandoned: d.abandoned, duplicateOf: d.duplicateOf, duplicateSuspects: d.duplicateSuspects, agentName: d.agentName, mine: d.mine, regionId: d.regionId, siteId: d.siteId, campaignId: d.campaignId, createdAt: d.createdAt, late: d.late, risks: d.risks });

  const statRows: StatRow[] = visible.map(d => ({ cohortId: d.campaignId ? 'demo-g-adjame' : null, teamId: SPECS.find(x => `demo-census-${x.n}` === d.id)?.agent === 'awa' ? 'demo-t-marches' : null, status: d.status, statusAt: d.statusAt, createdAt: d.createdAt, regionId: d.regionId, siteId: d.siteId, campaignId: d.campaignId, sector: d.sector, agentUserId: SPECS.find(s => `demo-census-${s.n}` === d.id)!.agent === 'awa' ? AGENTS.awa.id : AGENTS.koffi.id, abandonedAt: d.abandonedAt, abandonReason: d.abandonReason, duplicateOf: null, duplicateSuspects: d.duplicateSuspects, situation: d.situation, proposedSituation: d.proposedSituation, path: d.path, milestones: d.milestones, followupStartedAt: d.followupStartedAt }));
  const stats: StatsView = {
    indicators: deskIndicators(statRows, visible.flatMap(d => d.charges.map(c => ({ payer: c.payer, amount: c.amount, status: c.status }))), now),
    names: { units: Object.fromEntries(UNITS.map(u => [u.id, u.name])), agents: { [AGENTS.awa.id]: AGENTS.awa.name, [AGENTS.koffi.id]: AGENTS.koffi.name } },
    generatedAt: iso(now),
  };
  const members: MemberRow[] = [
    { userId: AGENTS.awa.id, name: AGENTS.awa.name, role: 'INTAKE_AGENT', unitId: 'demo-s-plateau', roleLabel: ROLE_LABELS.INTAKE_AGENT, canHold: true },
    { userId: AGENTS.koffi.id, name: AGENTS.koffi.name, role: 'SITE_MANAGER', unitId: 'demo-s-bouake', roleLabel: ROLE_LABELS.SITE_MANAGER, canHold: true },
    { userId: 'demo-u-legal', name: 'Me Aïcha Touré', role: 'LEGAL_REVIEWER', unitId: null, roleLabel: ROLE_LABELS.LEGAL_REVIEWER, canHold: false },
  ];
  const tariffs: TariffsView = {
    effective: { ...defaultTariff(), version: null },
    items: [{ id: 'demo-tariff-1', version: 1, mode: 'MIXED', lines: [{ type: 'SERVICE', amount: 20000, agency: 10000, waived: 0 }], note: 'Exemple : le GUDE-PME prend la moitié des honoraires pendant la campagne.', status: 'PROPOSED', proposedAt: iso(now - 3 * DAY), decidedAt: null, decisionNote: null }],
    canPropose: head,
  };
  const agents = [
    { id: 'demo-a-1', name: AGENTS.awa.name, email: 'awa.exemple@sankofa-test.invalid', role: 'INTAKE_AGENT', unitId: 'demo-s-plateau', teamId: 'demo-t-marches', status: 'ACTIVE', invitedAt: iso(now - 30 * DAY), inviteExpiresAt: null, acceptedAt: iso(now - 29 * DAY), createdAt: iso(now - 30 * DAY), removedAt: null, removedReason: null, openDossiers: 6 },
    { id: 'demo-a-2', name: AGENTS.koffi.name, email: 'koffi.exemple@sankofa-test.invalid', role: 'SITE_MANAGER', unitId: 'demo-s-bouake', status: 'ACTIVE', invitedAt: iso(now - 25 * DAY), inviteExpiresAt: null, acceptedAt: iso(now - 24 * DAY), createdAt: iso(now - 25 * DAY), removedAt: null, removedReason: null, openDossiers: 3 },
    { id: 'demo-a-3', name: 'Me Aïcha Touré', email: 'aicha.exemple@sankofa-test.invalid', role: 'LEGAL_REVIEWER', unitId: null, status: 'ACTIVE', invitedAt: iso(now - 20 * DAY), inviteExpiresAt: null, acceptedAt: iso(now - 19 * DAY), createdAt: iso(now - 20 * DAY), removedAt: null, removedReason: null, openDossiers: 0 },
    { id: 'demo-a-4', name: '', email: 'nouvel.agent@sankofa-test.invalid', role: 'FINANCE_OFFICER', unitId: null, status: 'INVITED', invitedAt: iso(now - DAY), inviteExpiresAt: iso(now + 6 * DAY), acceptedAt: null, createdAt: iso(now - DAY), removedAt: null, removedReason: null, openDossiers: 0 },
  ];
  const agentEvents = [
    { id: 'demo-ae-1', agentName: AGENTS.awa.name, action: 'ACCEPTED', reason: null, reassigned: 0, by: 'AGENT', createdAt: iso(now - 29 * DAY) },
    { id: 'demo-ae-2', agentName: 'Nouvel agent', action: 'INVITED', reason: null, reassigned: 0, by: 'HEAD', createdAt: iso(now - DAY) },
  ];
  const review = (d: CensusDetail): ReviewView => ({
    recordStatus: d.dossier?.recordStatus ?? null,
    fields: { companyName: d.usualName, legalForm: 'SARLU', manager: d.name, activity: d.trade, city: d.city, capital: 100000, idDocumentType: 'CNI', idNumber: 'CI-TEST-000000' },
    idDocumentId: null,
    automatic: [{ label: 'Pièce d’identité lisible et en cours de validité', ok: true }, { label: 'Nom de l’entreprise renseigné', ok: true }, { label: 'Bail ou justificatif du lieu d’activité', ok: false }],
    documents: [],
  });
  return { profile, units: UNITS, details, visible, item, stats, members, tariffs, agents, agentEvents, review };
}

const refuse = (message = DEMO_REFUSED) => Promise.reject(new ApiRequestError(L(message), 409, 'DEMO'));
const csv = (rows: (string | number)[][]) => rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');

/** Answers a request during the visit, or undefined to let it through (reads outside the desk only). */
export function demoDeskRoute(role: InstitutionRole) {
  const data = demoDesk(role);
  return (method: string, path: string, body: unknown): Promise<unknown> | undefined => {
    const desk = path.startsWith('/v2/desk') || path.startsWith('/v2/businesses/demo-') || path.startsWith('/v2/partner');
    if (method !== 'GET') return refuse();
    if (!desk) return undefined;
    const b = (body ?? {}) as Record<string, unknown>;
    const p = path.split('?')[0]!;
    if (p === '/v2/desk/profile') return Promise.resolve(data.profile);
    if (p === '/v2/desk/units') return Promise.resolve(data.units);
    if (p === '/v2/desk/members') return Promise.resolve(data.members);
    if (p === '/v2/desk/stats') return Promise.resolve(data.stats);
    if (p === '/v2/desk/tariffs') return Promise.resolve(data.tariffs);
    if (p === '/v2/desk/sharing') return Promise.resolve({ canManage: deskCan(role, 'sharing.manage'), neverShared: NEVER_SHARED, items: DEMO_AGREEMENTS } satisfies SharingList);
    if (p.startsWith('/v2/desk/sharing/') && p.endsWith('/export')) {
      const a = DEMO_AGREEMENTS.find(x => p === `/v2/desk/sharing/${x.id}/export`);
      if (!a || a.state !== 'ACTIVE') return refuse('Accord pas en cours : rien n’est partagé.');
      const rows = data.visible.filter(d => d.campaignId === 'demo-c-adjame').map(d => ({ id: d.id, reference: d.reference, firstName: d.name.split(' ')[0] ?? '', lastName: d.name.split(' ').slice(1).join(' '), commune: d.commune, city: d.city, sector: d.sector, trade: d.trade, step: d.status, aid: 0 }));
      const label = { step: flowLabel, sector: (id: string) => SECTORS.find(x => x.id === id)?.label ?? id };
      if (a.level === 'INDIVIDUAL') { const consented = new Set(rows.filter(r => Number(r.id.split('-').pop()) % 2 === 0).map(r => r.id)); const t = individualTable(rows, a.fields, consented, label); return Promise.resolve({ name: 'partage-mode-test-par-personne.csv', csv: csv([['MODE TEST — données d’exemple'], t.header, ...t.lines]), rows: t.lines.length }); }
      const t = aggregateTable(rows, label);
      return Promise.resolve({ name: 'partage-mode-test-chiffres.csv', csv: csv([['MODE TEST — données d’exemple', '', ''], ['Indicateur', 'Détail', 'Nombre'], ...t]), rows: t.length });
    }
    if (p === '/v2/desk/aid') return Promise.resolve([{ campaignId: 'demo-c-adjame', ...DEMO_AID_USED }]);
    if (p === '/v2/desk/agents') return Promise.resolve(data.agents);
    if (p === '/v2/desk/agents/events') return Promise.resolve((body as { page?: unknown } | undefined)?.page !== undefined ? { page: 1, pageSize: 50, total: data.agentEvents.length, items: data.agentEvents } : data.agentEvents);
    if (p === '/v2/desk/imports') return Promise.resolve([{ id: 'demo-imp-1', fileName: 'recensement-adjame-exemple.csv', total: 40, created: 37, status: 'DONE', createdAt: new Date(Date.now() - 5 * DAY).toISOString(), mine: true }]);
    if (p === '/v2/desk/export') return Promise.resolve(b['kind'] === 'stats'
      ? { name: 'guichet-mode-test-chiffres.csv', csv: csv([['MODE TEST — données d’exemple', ''], ...indicatorRows(data.stats.indicators, (_k, id) => data.stats.names.units[id] ?? data.stats.names.agents[id] ?? id)]) }
      : { name: 'guichet-mode-test-dossiers.csv', csv: csv([['MODE TEST — données d’exemple'], ['Référence', 'Étape', 'Commune'], ...data.visible.map(d => [d.reference, d.status, d.commune])]) });
    if (p === '/v2/desk/census') {
      const q = String(b['q'] ?? '').toLowerCase();
      const rows = data.visible.filter(d => (!b['status'] || d.status === b['status']) && (!b['regionId'] || d.regionId === b['regionId']) && (!b['siteId'] || d.siteId === b['siteId']) && (!b['campaignId'] || d.campaignId === b['campaignId']) && (!b['sector'] || d.sector === b['sector']) && (b['abandoned'] ? d.abandoned : !d.abandoned) && (!b['duplicates'] || d.duplicateSuspects > 0) && (!q || `${d.name} ${d.usualName} ${d.reference} ${d.commune}`.toLowerCase().includes(q)));
      const counters: Record<string, number> = {};
      for (const d of data.visible) if (!d.abandoned) counters[d.status] = (counters[d.status] ?? 0) + 1;
      const page: CensusPage = { page: 1, pageSize: 25, total: rows.length, counters, items: rows.map(data.item) };
      return Promise.resolve(page);
    }
    const m = /^\/v2\/desk\/census\/([^/]+)(\/review)?$/.exec(p);
    const d = m ? data.visible.find(x => x.id === m[1]) : undefined;
    if (m && d) return Promise.resolve(m[2] ? data.review(d) : d);
    return refuse('Mode test : cette partie s’ouvre seulement avec un vrai dossier.');
  };
}
