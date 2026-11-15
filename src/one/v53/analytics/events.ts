// V5.3 § 9.2 — minimal, pseudonymous UX events. Names follow the cahier; the stored event is the existing funnel
// event when one already measures the same thing. Only the event name, channel, country code, declared intent and a
// rule version are ever sent: no name, phone, e-mail, registry number, tax id, document or biometric data.
export const UX_EVENTS = {
  ux_home_viewed: 'landing_viewed',
  ux_intent_selected: 'intent_selected',
  ux_diagnostic_started: 'diagnostic_started',
  ux_diagnostic_completed: 'diagnostic_completed',
  ux_first_value_viewed: 'ux_first_value_viewed',
  ux_draft_resumed: 'ux_draft_resumed',
  ux_precheck_completed: 'ux_precheck_completed',
  ux_offer_viewed: 'ux_offer_viewed',
  ux_existing_demo_viewed: 'ux_existing_demo_viewed',
  ux_support_requested: 'ux_support_requested',
  /** Recorded server-side by the engine (payments / staff proof), never from the browser. */
  ux_payment_confirmed: 'payment_confirmed',
} as const;
export type UxEvent = keyof typeof UX_EVENTS;
/** Events the browser may record (the database function holds the same allowlist). */
export const CLIENT_UX_EVENTS = ['ux_first_value_viewed', 'ux_draft_resumed', 'ux_precheck_completed', 'ux_offer_viewed', 'ux_existing_demo_viewed', 'ux_support_requested',
  // F12 Recovery: express dossier steps reached, failed saves, blocked at validation (signed-in only, database allowlist).
  'ux_express_step_1', 'ux_express_step_2', 'ux_express_step_3', 'ux_express_step_4', 'ux_express_save_failed', 'ux_express_submit_blocked'] as const;
export type ClientUxEvent = (typeof CLIENT_UX_EVENTS)[number];

/** Extra values allowed beside the event: short codes in a fixed shape, never free text. */
const SHAPE: Record<string, RegExp> = {
  country: /^[A-Z]{2}$/,
  // A version code starts with a letter, so a phone number, an e-mail or a registry number cannot pass.
  ruleset: /^[A-Za-z][A-Za-z0-9._-]{1,39}$/,
};
const IDENTIFIER_WORDS = /\b(rccm|ncc|ninea|ifu|niu|cni|passeport|passport)\b/i;
export function safeExtra(extra: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(extra)) {
    if (v === undefined) continue;
    const shape = SHAPE[k];
    if (!shape) throw new Error(`UX event field not allowed: ${k}`);
    if (!shape.test(v) || IDENTIFIER_WORDS.test(v)) throw new Error('UX event value looks like personal data');
    out[k] = v;
  }
  return out;
}
