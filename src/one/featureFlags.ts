// V5.1 § 13 — feature flags for atomic, reversible rollout. Switching one off hides its screens and endpoints
// without touching stored data. Browser-safe constants (no remote toggles, so nothing can be enabled from the client).
export const FEATURES = {
  informal_intent_v51: true,
  informal_kpis_v51: true,
  partner_batch_v51: true,
  whatsapp_formalization_v51: true,
} as const;
