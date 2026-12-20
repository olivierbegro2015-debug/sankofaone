// Guichet V6.1 : accompagnement sur 12 mois après la remise (J+7 … mois 12) et alertes de risque d'abandon ou de
// retard à règles fixes (P2). Pure and browser-safe: same facts, same answer; no prediction model, no decision.
import { FLOW_SLA_DAYS, type FlowStatus } from './flow';

const DAY = 86_400_000;
export const FOLLOWUP_STEPS = [
  { id: 'D7', days: 7, months: 0, label: 'J+7 : il a bien ses documents et son compte', hint: 'Vérifier qu’il a reçu ses documents et qu’il ouvre son compte SANKOFA ONE.' },
  { id: 'D30', days: 0, months: 1, label: 'Mois 1 : premières factures et comptes', hint: 'L’aider à faire ses premières factures et à noter ses recettes et dépenses.' },
  { id: 'M3', days: 0, months: 3, label: 'Mois 3 : déclarations', hint: 'Vérifier ses déclarations fiscales et sociales auprès des administrations.' },
  { id: 'M6', days: 0, months: 6, label: 'Mois 6 : point sur l’activité', hint: 'Parler de l’activité, des besoins de financement, de formation ou de marchés.' },
  { id: 'M12', days: 0, months: 12, label: 'Mois 12 : bilan de la première année', hint: 'Faire le bilan de l’année et proposer la suite (sans abonnement imposé).' },
] as const;
export type FollowupStepId = (typeof FOLLOWUP_STEPS)[number]['id'];
export const isFollowupStep = (v: unknown): v is FollowupStepId => FOLLOWUP_STEPS.some(s => s.id === v);
export type FollowupItem = { id: FollowupStepId; label: string; hint: string; dueAt: string; doneAt: string | null; state: 'DONE' | 'LATE' | 'DUE' | 'UPCOMING' };

/**
 * Échéance en mois calendaires (cahier GUDE-PME du 19 décembre 2026, SV-02 et T17) : même jour du mois, ou le
 * dernier jour du mois quand il n'existe pas (31 janvier + 3 mois = 30 avril). Heure d'Abidjan = UTC.
 */
export function addCalendarMonths(start: number, months: number): number {
  const d = new Date(start);
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
  const t = new Date(first);
  const lastDay = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return first + (Math.min(d.getUTCDate(), lastDay) - 1) * DAY;
}

/** The 12-month plan from the follow-up start. A check-in is DUE from its date, LATE 14 days after. */
export function followupPlan(startedAt: string | null, done: Partial<Record<FollowupStepId, string>>, now: number): FollowupItem[] {
  if (!startedAt) return [];
  const start = Date.parse(startedAt);
  return FOLLOWUP_STEPS.map(s => {
    const due = s.months ? addCalendarMonths(start, s.months) : start + s.days * DAY;
    const doneAt = done[s.id] ?? null;
    const state = doneAt ? 'DONE' : now >= due + 14 * DAY ? 'LATE' : now >= due ? 'DUE' : 'UPCOMING';
    return { id: s.id, label: s.label, hint: s.hint, dueAt: new Date(due).toISOString(), doneAt, state };
  });
}
/**
 * Relances d'un rendez-vous de suivi sans réponse (cahier GUDE-PME, SV-02) : à l'échéance, puis à J+7 et J+14 ;
 * à J+21 la tâche passe au référent du guichet. Une seule relance à la fois : la plus avancée déjà atteinte.
 */
export type FollowupAttempt = 'R0' | 'R7' | 'R14' | 'REFERENT';
export function followupAttempt(item: Pick<FollowupItem, 'dueAt' | 'doneAt'>, now: number): FollowupAttempt | null {
  if (item.doneAt) return null;
  const days = (now - Date.parse(item.dueAt)) / DAY;
  if (days < 0) return null;
  return days >= 21 ? 'REFERENT' : days >= 14 ? 'R14' : days >= 7 ? 'R7' : 'R0';
}
/** Clé sans doublon par dossier, jalon et tentative ; la première relance garde la clé d'avant ce lot. */
export const followupReminderKey = (censusId: string, step: FollowupStepId, attempt: FollowupAttempt) => `desk-followup:${censusId}:${step}${attempt === 'R0' ? '' : `:${attempt}`}`;

/** Error of a check-in, or ''. Only once per step, only after its date, only while the follow-up is active. */
export function followupCheckError(step: unknown, plan: readonly FollowupItem[], now: number): string {
  if (!isFollowupStep(step)) return 'Choisis le rendez-vous de suivi.';
  const item = plan.find(p => p.id === step);
  if (!item) return 'L’accompagnement n’a pas commencé.';
  if (item.doneAt) return 'Ce rendez-vous est déjà noté.';
  if (now < Date.parse(item.dueAt) - 3 * DAY) return 'Ce rendez-vous n’est pas encore arrivé.';
  return '';
}

export type RiskRow = { status: string; statusAt: string; createdAt: string; abandonedAt: string | null; phone: string | null; complementRequestedAt: string | null; entrepreneurDue: number; path: string | null; followupLate: number };
export const RISKS = {
  NO_CONTACT: 'Pas de téléphone et dossier pas encore commencé',
  STALLED: 'Dossier bloqué depuis longtemps à la même étape',
  MISSING_PIECES: 'Pièces manquantes depuis plus de 14 jours',
  COMPLEMENT: 'Complément demandé par l’administration depuis plus de 7 jours',
  UNPAID: 'Actes prêts mais frais pas encore payés depuis plus de 7 jours',
  FOLLOWUP: 'Rendez-vous d’accompagnement en retard',
} as const;
export type Risk = keyof typeof RISKS;
/** Fixed-rule risk alerts (never a prediction): each says why, the agent decides what to do. */
export function riskAlerts(r: RiskRow, now: number): Risk[] {
  if (r.abandonedAt) return [];
  const since = (iso: string | null) => iso ? (now - Date.parse(iso)) / DAY : 0;
  const out: Risk[] = [];
  const early = ['RECENSE', 'DIAGNOSTIC', 'ORIENTATION_VALIDEE'].includes(r.status);
  if (!r.phone && early && since(r.createdAt) > 7) out.push('NO_CONTACT');
  const sla = FLOW_SLA_DAYS[r.status as FlowStatus];
  const parked = r.status === 'ORIENTATION_VALIDEE' && r.path !== 'FORMALIZE';
  if (sla !== undefined && !parked && since(r.statusAt) > sla * 3) out.push('STALLED');
  if (r.status === 'PIECES_MANQUANTES' && since(r.statusAt) > 14) out.push('MISSING_PIECES');
  if (r.status === 'COMPLEMENT_DEMANDE' && since(r.complementRequestedAt ?? r.statusAt) > 7) out.push('COMPLEMENT');
  if (r.status === 'ACTES_A_SIGNER' && r.entrepreneurDue > 0 && since(r.statusAt) > 7) out.push('UNPAID');
  if (r.followupLate > 0) out.push('FOLLOWUP');
  return out;
}
