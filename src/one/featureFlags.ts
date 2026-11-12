// V5.1 § 13 — feature flags for atomic, reversible rollout. Switching one off hides its screens and endpoints
// without touching stored data. Browser-safe constants (no remote toggles, so nothing can be enabled from the client).
export const FEATURES = {
  informal_intent_v51: true,
  informal_kpis_v51: true,
  partner_batch_v51: true,
  whatsapp_formalization_v51: true,
  /** CDC e-Entreprenant: entreprenant pilot in Côte d'Ivoire, mode A (preparation + redirection) only. */
  formalisation_entreprenant_ci: true,
  /** Mode B stays off: no official API or written authorization exists. Never enable without both. */
  eentreprenant_api_ci: false,
  /** V5.2 (complément e-GUFE). Switching one off hides its screens and endpoints, never stored data. */
  v52_precheck: true,
  v52_existing_company: true,
  v52_tax_profile: true,
  v52_portable_dossier: true,
  /** The e-GUFE mode itself is server-side (EGUFE_MODE, default OFF); this flag only shows its status to admins. */
  v52_egufe_status: true,
  /** V5.3 (neuromarketing éthique). ADAPT only acts after the user's explicit « personalization » consent. */
  v53_adapt: true,
  v53_ux_events: true,
  v53_existing_demo: true,
  v53_kpis: true,
  /** A/B experiments stay off until a protocol is approved (src/one/v53/experiments). */
  v53_experiments: false,
} as const;
