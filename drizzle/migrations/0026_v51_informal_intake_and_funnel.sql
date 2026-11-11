-- V5.1 additive intake attributes on businesses (all optional, no status redefined)
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS initial_intent text CHECK (initial_intent IN ('ALREADY_OPERATING','NEW_ACTIVITY','ALREADY_REGISTERED')),
  ADD COLUMN IF NOT EXISTS activity_already_operating boolean,
  ADD COLUMN IF NOT EXISTS partial_registration_status text CHECK (partial_registration_status IN ('NONE','SOME_DOCUMENT','UNSURE')),
  ADD COLUMN IF NOT EXISTS operating_since_bucket text CHECK (operating_since_bucket IN ('LT1Y','1TO3Y','GT3Y','NO_ANSWER')),
  ADD COLUMN IF NOT EXISTS onboarding_channel text CHECK (onboarding_channel IN ('web','mobile','whatsapp','partner')),
  ADD COLUMN IF NOT EXISTS campaign_id text CHECK (campaign_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  ADD COLUMN IF NOT EXISTS referrer_partner_id uuid,
  ADD COLUMN IF NOT EXISTS diagnostic_ruleset_version text CHECK (char_length(diagnostic_ruleset_version) <= 40),
  ADD COLUMN IF NOT EXISTS country_capability_version text CHECK (char_length(country_capability_version) <= 40),
  ADD COLUMN IF NOT EXISTS intake_correlation_id uuid,
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;

-- One business per intake journey: a double click or reconnection returns the same business.
CREATE UNIQUE INDEX IF NOT EXISTS businesses_intake_correlation_uidx ON public.businesses (intake_correlation_id) WHERE intake_correlation_id IS NOT NULL;

-- Append-only, PII-free funnel events (one per journey and event).
CREATE TABLE public.funnel_events (
  id bigserial PRIMARY KEY,
  correlation_id uuid NOT NULL,
  event text NOT NULL CHECK (event IN ('landing_viewed','intent_selected','diagnostic_started','diagnostic_completed','quote_viewed','one_id_created','dossier_created','dossier_completed','payment_confirmed','dossier_submitted','official_proof_verified','subscription_activated','retention_30d','retention_90d')),
  channel text NOT NULL DEFAULT 'web' CHECK (channel IN ('web','mobile','whatsapp','partner')),
  country text CHECK (country ~ '^[A-Z]{2}$'),
  intent text CHECK (intent IN ('ALREADY_OPERATING','NEW_ACTIVITY','ALREADY_REGISTERED')),
  ruleset_version text CHECK (char_length(ruleset_version) <= 40),
  is_test boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (correlation_id, event)
);
GRANT SELECT ON public.funnel_events TO authenticated;
GRANT ALL ON public.funnel_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.funnel_events_id_seq TO service_role;
ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read funnel events" ON public.funnel_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.funnel_events_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'funnel events are append-only'; END; $$;
CREATE TRIGGER funnel_events_no_update BEFORE UPDATE OR DELETE ON public.funnel_events FOR EACH ROW EXECUTE FUNCTION public.funnel_events_immutable();

-- Public entry point: only browser-side funnel steps, deduplicated, no personal data accepted.
CREATE OR REPLACE FUNCTION public.record_funnel_event(_correlation_id uuid, _event text, _channel text DEFAULT 'web', _country text DEFAULT NULL, _intent text DEFAULT NULL, _ruleset_version text DEFAULT NULL, _is_test boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _event NOT IN ('landing_viewed','intent_selected','diagnostic_started','diagnostic_completed','quote_viewed','one_id_created') THEN
    RAISE EXCEPTION 'event not allowed';
  END IF;
  INSERT INTO public.funnel_events (correlation_id, event, channel, country, intent, ruleset_version, is_test)
  VALUES (_correlation_id, _event, COALESCE(_channel, 'web'), _country, _intent, _ruleset_version, COALESCE(_is_test, false))
  ON CONFLICT (correlation_id, event) DO NOTHING;
END; $$;
REVOKE ALL ON FUNCTION public.record_funnel_event(uuid, text, text, text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_funnel_event(uuid, text, text, text, text, text, boolean) TO anon, authenticated;