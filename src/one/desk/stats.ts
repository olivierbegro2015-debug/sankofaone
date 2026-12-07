// Guichet numérique V6.1 : indicateurs du tableau de bord, une seule définition pour l'écran, l'export et les tests.
// Inputs are light projections of the census rows and charges in the viewer's scope; outputs hold no personal data.
import { FLOW, isLate, type FlowStatus } from './flow';
import { ABANDON_REASONS, SECTORS } from './census';
import { monthSeries } from '../dataAnalytics';

export type StatRow = {
  status: string; statusAt: string; createdAt: string; regionId: string | null; siteId: string | null; campaignId: string | null;
  /** Beneficiary group of the campaign, and current team of the agent who recorded the census (both optional). */
  cohortId?: string | null; teamId?: string | null;
  sector: string; agentUserId: string; abandonedAt: string | null; abandonReason: string | null; duplicateOf: string | null;
  duplicateSuspects: number; situation: string | null; proposedSituation: string; path: string | null;
  milestones: Record<string, string>; followupStartedAt: string | null;
};
export type StatCharge = { payer: 'ENTREPRENEUR' | 'AGENCY'; amount: number; status: 'DUE' | 'PAID' | 'WAIVED' };

const order = (s: string) => FLOW.findIndex(f => f.id === s);
/** Position used to know which steps a row has passed (a refusal stops right after the deposit). */
const progress = (s: string) => s === 'REFUS_OFFICIEL' ? order('COMPLEMENT_DEMANDE') : order(s);
export function reached(row: Pick<StatRow, 'status' | 'milestones'>, step: FlowStatus): boolean {
  if (row.milestones[step]) return true;
  if (step === 'REFUS_OFFICIEL') return row.status === 'REFUS_OFFICIEL';
  if (step === 'COMPLEMENT_DEMANDE' || step === 'EN_INSTRUCTION') return row.status === step;
  return progress(row.status) >= order(step);
}
const DAY = 86_400_000;
const at = (row: StatRow, step: FlowStatus) => step === 'RECENSE' ? row.createdAt : row.milestones[step] ?? null;
export const DELAY_PAIRS: [FlowStatus, FlowStatus, string][] = [
  ['RECENSE', 'DOSSIER_OUVERT', 'Du recensement au dossier ouvert'],
  ['DOSSIER_OUVERT', 'CONTROLE_JURIDIQUE', 'Du dossier ouvert au contrôle juridique'],
  ['CONTROLE_JURIDIQUE', 'ACTES_A_SIGNER', 'Durée du contrôle juridique'],
  ['ACTES_A_SIGNER', 'TRANSMIS', 'Des actes à signer au dépôt'],
  ['TRANSMIS', 'IMMATRICULATION_CONFIRMEE', 'Du dépôt à l’immatriculation'],
];
type Group = { key: string; census: number; registered: number };
const groupBy = (rows: StatRow[], key: (r: StatRow) => string | null): Group[] => {
  const m = new Map<string, Group>();
  for (const r of rows) { const k = key(r) ?? ''; const g = m.get(k) ?? { key: k, census: 0, registered: 0 }; g.census++; if (reached(r, 'IMMATRICULATION_CONFIRMEE')) g.registered++; m.set(k, g); }
  return [...m.values()].sort((a, b) => b.census - a.census);
};

export function deskIndicators(all: readonly StatRow[], charges: readonly StatCharge[], now: number) {
  const duplicates = all.filter(r => r.duplicateOf).length;
  const rows = all.filter(r => !r.duplicateOf);
  const count = (f: (r: StatRow) => boolean) => rows.filter(f).length;
  const census = rows.length;
  const opened = count(r => reached(r, 'DOSSIER_OUVERT'));
  const registered = count(r => reached(r, 'IMMATRICULATION_CONFIRMEE'));
  const byStatus = Object.fromEntries(FLOW.map(f => [f.id, count(r => r.status === f.id)])) as Record<FlowStatus, number>;
  const delays = DELAY_PAIRS.map(([from, to, label]) => {
    const spans = rows.map(r => { const a = at(r, from), b = at(r, to); return a && b ? (Date.parse(b) - Date.parse(a)) / DAY : null; }).filter((d): d is number => d !== null && d >= 0);
    return { from, to, label, dossiers: spans.length, averageDays: spans.length ? Math.round((spans.reduce((s, d) => s + d, 0) / spans.length) * 10) / 10 : null };
  });
  const sum = (f: (c: StatCharge) => boolean) => charges.filter(f).reduce((s, c) => s + c.amount, 0);
  const billed = sum(c => c.status !== 'WAIVED');
  const reasons = Object.fromEntries(ABANDON_REASONS.map(a => [a.id, count(r => Boolean(r.abandonedAt) && r.abandonReason === a.id)]));
  const followed = (days: number) => count(r => Boolean(r.followupStartedAt) && !r.abandonedAt && now - Date.parse(r.followupStartedAt!) >= days * DAY);
  return {
    census,
    informal: count(r => ['INFORMAL', 'ENTREPRENANT'].includes(r.situation ?? r.proposedSituation)),
    opened,
    incomplete: byStatus.PIECES_MANQUANTES,
    transmitted: count(r => reached(r, 'TRANSMIS')),
    registered,
    conversionPercent: census ? Math.round((registered / census) * 1000) / 10 : 0,
    byStatus,
    delays,
    late: count(r => isLate({ status: r.status, statusAt: r.statusAt, abandonedAt: r.abandonedAt, path: r.path }, now)),
    byRegion: groupBy(rows, r => r.regionId),
    bySite: groupBy(rows, r => r.siteId),
    bySector: groupBy(rows, r => r.sector || null),
    byCampaign: groupBy(rows, r => r.campaignId),
    byAgent: groupBy(rows, r => r.agentUserId),
    byTeam: groupBy(rows, r => r.teamId ?? null),
    byCohort: groupBy(rows.filter(r => r.campaignId), r => r.cohortId ?? null),
    amounts: {
      agencyFinanced: sum(c => c.payer === 'AGENCY'), agencyEngaged: sum(c => c.payer === 'AGENCY' && c.status === 'DUE'), agencyJustified: sum(c => c.payer === 'AGENCY' && c.status === 'PAID'),
      entrepreneurPaid: sum(c => c.payer === 'ENTREPRENEUR' && c.status === 'PAID'), entrepreneurDue: sum(c => c.payer === 'ENTREPRENEUR' && c.status === 'DUE'), waived: sum(c => c.status === 'WAIVED'),
      averageCost: opened ? Math.round(billed / opened) : 0,
    },
    followed: { months3: followed(90), months6: followed(180), months12: followed(365) },
    abandoned: { total: count(r => Boolean(r.abandonedAt)), reasons },
    anomalies: { duplicates, suspected: count(r => r.duplicateSuspects > 0) },
    trend: {
      census: monthSeries(rows, r => r.createdAt, 12, new Date(now)),
      opened: monthSeries(rows, r => at(r, 'DOSSIER_OUVERT'), 12, new Date(now)),
      registered: monthSeries(rows, r => at(r, 'IMMATRICULATION_CONFIRMEE'), 12, new Date(now)),
      abandoned: monthSeries(rows, r => r.abandonedAt, 12, new Date(now)),
    },
  };
}
export type DeskIndicators = ReturnType<typeof deskIndicators>;

/** Aggregated CSV rows (indicator, value): never names, phones or ID numbers. `names` maps unit/agent ids to labels. */
export function indicatorRows(k: DeskIndicators, names: (kind: 'region' | 'site' | 'campaign' | 'agent' | 'team' | 'cohort', id: string) => string): (string | number)[][] {
  const rows: (string | number)[][] = [
    ['Entrepreneurs recensés', k.census], ['Activités informelles identifiées', k.informal], ['Dossiers ouverts', k.opened], ['Dossiers incomplets', k.incomplete],
    ['Dossiers déposés', k.transmitted], ['Entreprises immatriculées', k.registered], ['Taux de transformation (%)', k.conversionPercent], ['Dossiers en retard', k.late],
    ...FLOW.map(f => [`Étape : ${f.label}`, k.byStatus[f.id]]),
    ...k.delays.map(d => [`Délai moyen (jours) : ${d.label}`, d.averageDays ?? '']),
    ['Montant pris en charge par l’agence', k.amounts.agencyFinanced], ['Montant engagé par l’agence (à régler)', k.amounts.agencyEngaged], ['Montant justifié par l’agence (réglé)', k.amounts.agencyJustified],
    ['Montant payé par les entrepreneurs', k.amounts.entrepreneurPaid], ['Montant restant dû par les entrepreneurs', k.amounts.entrepreneurDue], ['Montant exonéré', k.amounts.waived], ['Coût moyen par dossier ouvert', k.amounts.averageCost],
    ['Entreprises accompagnées depuis 3 mois', k.followed.months3], ['Entreprises accompagnées depuis 6 mois', k.followed.months6], ['Entreprises accompagnées depuis 12 mois', k.followed.months12],
    ['Abandons', k.abandoned.total], ...ABANDON_REASONS.map(a => [`Abandon : ${a.label}`, k.abandoned.reasons[a.id] ?? 0]),
    ['Doublons confirmés', k.anomalies.duplicates], ['Doublons possibles à vérifier', k.anomalies.suspected],
  ];
  for (const g of k.byRegion) rows.push([`Région : ${g.key ? names('region', g.key) : 'Non rattachée'}`, `${g.census} recensés / ${g.registered} immatriculés`]);
  for (const g of k.bySite) rows.push([`Site : ${g.key ? names('site', g.key) : 'Non rattaché'}`, `${g.census} recensés / ${g.registered} immatriculés`]);
  for (const g of k.bySector) rows.push([`Secteur : ${SECTORS.find(s => s.id === g.key)?.label ?? 'Non renseigné'}`, `${g.census} recensés / ${g.registered} immatriculés`]);
  for (const g of k.byCampaign) rows.push([`Campagne : ${g.key ? names('campaign', g.key) : 'Hors campagne'}`, `${g.census} recensés / ${g.registered} immatriculés`]);
  for (const g of k.byAgent) rows.push([`Agent : ${names('agent', g.key)}`, `${g.census} recensés / ${g.registered} immatriculés`]);
  for (const g of k.byTeam) rows.push([`Équipe : ${g.key ? names('team', g.key) : 'Sans équipe'}`, `${g.census} recensés / ${g.registered} immatriculés`]);
  for (const g of k.byCohort) rows.push([`Groupe de bénéficiaires : ${g.key ? names('cohort', g.key) : 'Campagne, sans groupe'}`, `${g.census} recensés / ${g.registered} immatriculés`]);
  return rows;
}
