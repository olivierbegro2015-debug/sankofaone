-- « Mes données »: current consent per purpose and an append-only history. Written only by server functions.
CREATE TABLE public.user_consents (
  user_id uuid NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('marketing_email', 'whatsapp_updates', 'ai_history', 'product_research')),
  granted boolean NOT NULL,
  policy_version text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, purpose)
);
GRANT ALL ON public.user_consents TO service_role;
ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.consent_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid,
  purpose text NOT NULL,
  granted boolean NOT NULL,
  policy_version text NOT NULL,
  source text NOT NULL DEFAULT 'app' CHECK (source IN ('app', 'whatsapp', 'signup')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consent_events_user_created ON public.consent_events (user_id, created_at DESC);
GRANT ALL ON public.consent_events TO service_role;
ALTER TABLE public.consent_events ENABLE ROW LEVEL SECURITY;