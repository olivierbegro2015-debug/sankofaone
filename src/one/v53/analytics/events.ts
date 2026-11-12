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
export const CLIENT_UX_EVENTS = ['ux_first_value_viewed', 'ux_draft_resumed', 'ux_precheck_completed', 'ux_offer_viewed', 'ux_existing_demo_viewed', 'ux_support_requested'] as const;
export type ClientUxEvent = (typeof CLIENT_UX_EVENTS)[number];

const PII = [
  /[^\s@]+@[^\s@]+\.[a-z]{2,}/i, // e-mail
  /\+?\d[\d\s.-]{7,}\d/, // phone number
  /\b[A-Z]{2}-[A-Z]{3}-\d{2,4}-[A-Z]-\d+/i, // OHADA registry number (RCCM style)
  /\b(rccm|ncc|ninea|ifu|niu|cni|passeport|passport)\b/i,
];
/** Extra values allowed beside the event: short codes only, never free text. */
export function safeExtra(extra: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(extra)) {
    if (v === undefined) continue;
    if (!['country', 'ruleset'].includes(k)) throw new Error(`UX event field not allowed: ${k}`);
    if (v.length > 40 || PII.some(p => p.test(v))) throw new Error('UX event value looks like personal data');
    out[k] = v;
  }
  return out;
}
