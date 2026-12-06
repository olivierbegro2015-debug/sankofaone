// Automatic client reminders (browser-safe, deterministic): what is still waiting on the client, and when to
// remind. Each reminder has fixed milestones (in days) and a stable key, so a run never sends the same one twice.
export const REMINDERS_VERSION = 'RELANCES-2026-11-14';
export type ReminderKind = 'finish_dossier' | 'add_certificate' | 'entreprenant_receipt' | 'sign_documents' | 'choose_plan';
export const REMINDER_DAYS: Record<ReminderKind, readonly number[]> = {
  finish_dossier: [2, 7, 21],
  add_certificate: [7, 14, 30],
  entreprenant_receipt: [3, 10, 30],
  sign_documents: [2, 5, 14],
  choose_plan: [3, 10, 30],
};
export const REMINDER_TEXT: Record<ReminderKind, { title: string; body: string; action: string }> = {
  finish_dossier: { title: 'Ton dossier t’attend', body: 'Il reste quelques informations ou pièces pour envoyer ton dossier « {dossier} ».', action: 'Terminer mon dossier' },
  add_certificate: { title: 'Ajoute ton certificat', body: 'Dès que tu reçois le certificat de ton entreprise, ajoute-le dans « Mon suivi » : il sera lu et contrôlé tout de suite.', action: 'Ajouter mon certificat' },
  entreprenant_receipt: { title: 'Ta déclaration gratuite', body: 'Fais ta déclaration sur le site officiel, puis ajoute le justificatif reçu dans « Mes démarches ».', action: 'Ajouter mon justificatif' },
  sign_documents: { title: 'Des documents à signer', body: '{count} document(s) de « {dossier} » attendent ta signature électronique dans ton coffre.', action: 'Signer mes documents' },
  choose_plan: { title: 'Ton entreprise est enregistrée', body: 'Choisis ton abonnement pour ouvrir Gérer, Sécuriser et Développer.', action: 'Choisir mon abonnement' },
};

export type ReminderInput = {
  recordId: string;
  status: string;
  origin?: unknown;
  /** Time the waiting state started (ISO). */
  since: string;
  hasCertificate?: boolean;
  hasReceipt?: boolean;
  toSign?: number;
  hasPlan?: boolean;
};

/** Which reminder applies to this dossier right now (at most one, the most useful). */
export function reminderFor(r: ReminderInput): ReminderKind | null {
  if (r.toSign && r.toSign > 0 && ['IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED'].includes(r.status)) return 'sign_documents';
  if (r.status === 'DRAFT') return 'finish_dossier';
  if (r.status === 'DEPOSIT_REPORTED' && !r.origin && !r.hasCertificate) return 'add_certificate';
  if (r.status === 'APPROVED' && r.origin === 'ENTREPRENANT_DECLARATION' && !r.hasReceipt) return 'entreprenant_receipt';
  if (r.status === 'OFFICIAL_PROOF_RECORDED' && !r.hasPlan) return 'choose_plan';
  return null;
}

/** Latest milestone reached (days since `since`), or null when none is due yet or the last one is long past. */
export function dueMilestone(kind: ReminderKind, since: string, nowMs: number): number | null {
  const days = (nowMs - Date.parse(since)) / 864e5;
  if (!Number.isFinite(days) || days < 0) return null;
  const reached = REMINDER_DAYS[kind].filter(d => d <= days);
  const last = reached[reached.length - 1];
  // A milestone is only sent within 3 days of being reached (an old dossier is not flooded on the first run).
  return last !== undefined && days - last <= 3 ? last : null;
}

export const reminderKey = (kind: ReminderKind, recordId: string, milestone: number) => `remind:${kind}:${recordId}:${milestone}`.slice(0, 160);
export const fillReminder = (s: string, v: { dossier?: string; count?: number }) => s.replace('{dossier}', v.dossier ?? '').replace('{count}', String(v.count ?? 0));

/** Steps waiting on the Legalis team (never on the client): the team is reminded at fixed milestones; nothing is
 * filed or approved automatically — the notice only points to the pending human action. */
export type StaffStep = 'review' | 'deposit' | 'proof_check';
export const STAFF_STEP_DAYS: Record<StaffStep, readonly number[]> = { review: [1, 3, 7], deposit: [2, 5, 10], proof_check: [1, 3, 7] };
export const STAFF_STEP_TEXT: Record<StaffStep, string> = {
  review: 'Dossier en attente de contrôle depuis {days} jour(s)',
  deposit: 'Dossier validé, dépôt en attente depuis {days} jour(s)',
  proof_check: 'Preuve officielle lue automatiquement, à revérifier depuis {days} jour(s)',
};
export function staffStepFor(r: { status: string; origin?: unknown; hasCertificate?: boolean; proofAutoPending?: boolean }): StaffStep | null {
  if (r.status === 'IN_REVIEW') return 'review';
  if (r.status === 'APPROVED' && r.origin !== 'ENTREPRENANT_DECLARATION') return 'deposit';
  if (r.status === 'OFFICIAL_PROOF_RECORDED' && r.proofAutoPending) return 'proof_check';
  return null;
}
export function dueStaffMilestone(step: StaffStep, since: string, nowMs: number): number | null {
  const days = (nowMs - Date.parse(since)) / 864e5;
  if (!Number.isFinite(days) || days < 0) return null;
  const reached = STAFF_STEP_DAYS[step].filter(d => d <= days);
  return reached.length ? reached[reached.length - 1]! : null;
}
export const staffStepKey = (step: StaffStep, recordId: string, milestone: number) => `staff:step:${step}:${recordId}:${milestone}`.slice(0, 160);
