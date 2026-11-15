// SANKOFA RECOVERY (cahier V6.3–V7, F12) — browser-safe, deterministic rules for bringing a person back to an
// interrupted creation dossier without commercial pressure: reminders respect the person's choice and a global
// frequency cap, messages name the exact missing pieces with no artificial urgency, an advisor is offered on
// repeated blockers, and step metrics are aggregated (journeys, never people) with small groups masked.
export const RECOVERY_VERSION = 'RECOVERY-2026-11-15.1';
/** At most one « finish your dossier » reminder per person in this window, whatever the number of dossiers. */
export const RECOVERY_MIN_GAP_DAYS = 5;
/** Missing pieces named in a reminder (the rest stays visible in the dossier itself). */
export const RECOVERY_MAX_ITEMS = 3;
/** Below this many journeys a step figure is hidden (no individual exposure). */
export const RECOVERY_MIN_GROUP = 5;

/** A reminder may go out only if the person has not switched them off and none was sent recently. */
export function recoveryAllowed(p: { enabled: boolean | null | undefined; lastSentAt: string | null | undefined; nowMs: number }): boolean {
  if (p.enabled === false) return false;
  if (!p.lastSentAt) return true;
  const last = Date.parse(p.lastSentAt);
  return !Number.isFinite(last) || p.nowMs - last >= RECOVERY_MIN_GAP_DAYS * 864e5;
}

/** Calm, factual reminder text: the draft is kept as is, and here is exactly what is missing. */
export function recoveryBody(dossier: string, blockers: string[]): string {
  const items = blockers.slice(0, RECOVERY_MAX_ITEMS).map(b => b.replace(/\.$/, ''));
  const more = blockers.length > RECOVERY_MAX_ITEMS ? ` (+${blockers.length - RECOVERY_MAX_ITEMS})` : '';
  const head = `Ton dossier « ${dossier} » est gardé tel quel. Tu reprends là où tu t’es arrêté.`;
  return items.length ? `${head} Il reste : ${items.join(' ; ')}${more}.` : `${head} Il ne reste qu’à vérifier et envoyer.`;
}
/** Words a recovery message must never use (no false urgency, no pressure). */
export const PRESSURE_WORDS = /\b(urgent|vite|dernière chance|immédiatement|avant qu’il ne soit trop tard|offre limitée|derniers jours|expire)\b|!/i;

/** Repeated save failures or a dossier that cannot be sent: offer a human straight away. */
export function frictionHigh(p: { failedSaves: number; blockedAtValidation: boolean }): boolean {
  return p.failedSaves >= 2 || p.blockedAtValidation;
}

// ---------- Aggregated step metrics (F12-05) ----------
export const EXPRESS_STEP_EVENTS = ['ux_express_step_1', 'ux_express_step_2', 'ux_express_step_3', 'ux_express_step_4'] as const;
export type ExpressStepEvent = (typeof EXPRESS_STEP_EVENTS)[number];
export const EXPRESS_STEP_LABEL = ['Mon projet', 'Moi', 'Mes papiers', 'Je vérifie'];
export type StepRow = { step: string; journeys: number | null; fromPrevious: number | null };
export type RecoveryReport = { version: string; steps: StepRow[]; saveFailures: number | null; blockedAtValidation: number | null; resumed: number | null; submitted: number | null };

/** One count per journey and event (the database already keeps a single row per pair), tests excluded. */
export function recoveryReport(events: { correlation_id: string; event: string; is_test?: boolean | null }[]): RecoveryReport {
  const by = new Map<string, Set<string>>();
  for (const e of events) {
    if (e.is_test) continue;
    const s = by.get(e.event) ?? new Set<string>(); s.add(e.correlation_id); by.set(e.event, s);
  }
  const n = (ev: string) => by.get(ev)?.size ?? 0;
  const mask = (v: number) => (v < RECOVERY_MIN_GROUP ? null : v);
  const steps = EXPRESS_STEP_EVENTS.map((ev, i) => {
    const here = n(ev), prev = i ? n(EXPRESS_STEP_EVENTS[i - 1]!) : 0;
    return { step: EXPRESS_STEP_LABEL[i]!, journeys: mask(here), fromPrevious: i && prev >= RECOVERY_MIN_GROUP && here >= RECOVERY_MIN_GROUP ? Math.round((Math.min(here, prev) / prev) * 100) : null };
  });
  return { version: RECOVERY_VERSION, steps, saveFailures: mask(n('ux_express_save_failed')), blockedAtValidation: mask(n('ux_express_submit_blocked')), resumed: mask(n('ux_draft_resumed')), submitted: mask(n('dossier_submitted')) };
}
