-- 1. Notifications: one notification per dedupe key (daily jobs can run twice without duplicates).
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS dedupe_key text CHECK (dedupe_key IS NULL OR char_length(dedupe_key) <= 200);
CREATE UNIQUE INDEX IF NOT EXISTS notifications_dedupe_key_uq ON public.notifications (dedupe_key);

-- 2. Automatic tax obligations: one row per business and rule key.
CREATE UNIQUE INDEX IF NOT EXISTS records_obligation_source_uq ON public.records (business_id, (data->>'source')) WHERE kind = 'obligations' AND data ? 'source';

-- 3. Consents applied, saved and journaled in one transaction.
CREATE OR REPLACE FUNCTION public.apply_user_consent(_user uuid, _purpose text, _granted boolean, _version text, _email text, _source text DEFAULT 'app')
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF _purpose NOT IN ('marketing_email', 'whatsapp_updates', 'product_research') THEN RETURN 'invalid'; END IF;
  IF _version IS NULL OR char_length(_version) > 40 OR char_length(coalesce(_source, '')) > 40 THEN RETURN 'invalid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_user::text || ':' || _purpose));
  IF _purpose = 'marketing_email' THEN
    IF coalesce(_email, '') = '' THEN RETURN 'no_email'; END IF;
    IF _granted THEN
      INSERT INTO public.newsletter_subscribers (email, consent_at) VALUES (lower(_email), now())
      ON CONFLICT (email) DO UPDATE SET consent_at = excluded.consent_at;
    ELSE
      DELETE FROM public.newsletter_subscribers WHERE email = lower(_email);
    END IF;
  ELSIF _purpose = 'whatsapp_updates' THEN
    UPDATE public.whatsapp_contacts SET opted_out_at = CASE WHEN _granted THEN NULL ELSE now() END, updated_at = now() WHERE user_id = _user;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 0 THEN RETURN 'no_whatsapp'; END IF;
  END IF;
  INSERT INTO public.user_consents (user_id, purpose, granted, policy_version, updated_at) VALUES (_user, _purpose, _granted, _version, now())
  ON CONFLICT (user_id, purpose) DO UPDATE SET granted = excluded.granted, policy_version = excluded.policy_version, updated_at = excluded.updated_at;
  INSERT INTO public.consent_events (user_id, purpose, granted, policy_version, source) VALUES (_user, _purpose, _granted, _version, coalesce(_source, 'app'));
  RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION public.apply_user_consent(uuid, text, boolean, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_user_consent(uuid, text, boolean, text, text, text) TO service_role;

-- 4. WhatsApp alerts per module: client choices and a durable outbox (service role only).
CREATE TABLE public.whatsapp_alert_prefs (
  user_id uuid NOT NULL,
  module text NOT NULL CHECK (module IN ('CREATE', 'MANAGE', 'SECURE', 'GROW')),
  enabled boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, module)
);
GRANT ALL ON public.whatsapp_alert_prefs TO service_role;
ALTER TABLE public.whatsapp_alert_prefs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.whatsapp_alert_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  business_id uuid,
  module text NOT NULL CHECK (module IN ('CREATE', 'MANAGE', 'SECURE', 'GROW')),
  alert_type text NOT NULL CHECK (char_length(alert_type) BETWEEN 2 AND 60),
  dedupe_key text NOT NULL UNIQUE CHECK (char_length(dedupe_key) <= 200),
  lang text NOT NULL DEFAULT 'fr' CHECK (lang IN ('fr', 'en', 'pt', 'es', 'ar')),
  params jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(params) = 'array' AND jsonb_array_length(params) <= 6),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'FAILED', 'SKIPPED', 'EXPIRED')),
  delivery_status text CHECK (delivery_status IS NULL OR delivery_status IN ('accepted', 'sent', 'delivered', 'read', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 200),
  provider_message_id text UNIQUE CHECK (provider_message_id IS NULL OR char_length(provider_message_id) <= 200),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  delivery_at timestamptz
);
CREATE INDEX whatsapp_alert_outbox_due_idx ON public.whatsapp_alert_outbox (status, next_attempt_at);
CREATE INDEX whatsapp_alert_outbox_user_idx ON public.whatsapp_alert_outbox (user_id, created_at DESC);
GRANT ALL ON public.whatsapp_alert_outbox TO service_role;
ALTER TABLE public.whatsapp_alert_outbox ENABLE ROW LEVEL SECURITY;

-- 5. Partner API inside the partner space: apps linked to an approved partner, and access requests.
ALTER TABLE public.api_clients ADD COLUMN IF NOT EXISTS partner_user_id uuid;
CREATE INDEX IF NOT EXISTS api_clients_partner_idx ON public.api_clients (partner_user_id);

CREATE TABLE public.api_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  app_name text NOT NULL CHECK (char_length(app_name) BETWEEN 2 AND 120),
  family text NOT NULL CHECK (family IN ('ADMINISTRATION', 'PAYMENT', 'FINANCE', 'PARTNER', 'MESSAGING', 'MOBILE')),
  scopes text[] NOT NULL CHECK (cardinality(scopes) BETWEEN 1 AND 20),
  countries text[] NOT NULL DEFAULT '{}' CHECK (cardinality(countries) <= 60),
  use_case text NOT NULL CHECK (char_length(use_case) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REFUSED', 'WITHDRAWN')),
  review_note text CHECK (review_note IS NULL OR char_length(review_note) <= 1000),
  client_id uuid REFERENCES public.api_clients(id),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX api_access_requests_one_pending ON public.api_access_requests (user_id) WHERE status = 'PENDING';
GRANT ALL ON public.api_access_requests TO service_role;
ALTER TABLE public.api_access_requests ENABLE ROW LEVEL SECURITY;

-- 6. e-TribCom (Tribunal de commerce d'Abidjan): modification transmissions and an append-only event log.
CREATE TABLE public.etrib_transmissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  record_id uuid NOT NULL,
  amendment_type text NOT NULL CHECK (char_length(amendment_type) <= 40),
  reference text NOT NULL UNIQUE CHECK (reference ~ '^SNK-ETC-[A-Z0-9]{10}$'),
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  channel text NOT NULL DEFAULT 'MANUAL' CHECK (channel IN ('API', 'MANUAL')),
  status text NOT NULL DEFAULT 'PREPARED' CHECK (status IN ('PREPARED', 'SENT', 'ACKNOWLEDGED', 'INFO_REQUESTED', 'REJECTED', 'REGISTRY_REPORTED', 'VERIFIED', 'FAILED')),
  external_ref text CHECK (external_ref IS NULL OR char_length(external_ref) <= 120),
  prepared_by uuid NOT NULL,
  sent_at timestamptz,
  last_event_at timestamptz,
  verified_by uuid,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX etrib_transmissions_open_uq ON public.etrib_transmissions (record_id) WHERE status NOT IN ('REJECTED', 'FAILED', 'VERIFIED');
GRANT ALL ON public.etrib_transmissions TO service_role;
ALTER TABLE public.etrib_transmissions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.etrib_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transmission_id uuid REFERENCES public.etrib_transmissions(id),
  direction text NOT NULL CHECK (direction IN ('OUT', 'IN')),
  event text NOT NULL CHECK (char_length(event) BETWEEN 2 AND 60),
  delivery_id text CHECK (delivery_id IS NULL OR char_length(delivery_id) <= 120),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX etrib_events_delivery_uq ON public.etrib_events (delivery_id) WHERE delivery_id IS NOT NULL;
GRANT ALL ON public.etrib_events TO service_role;
ALTER TABLE public.etrib_events ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.etrib_events_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'etrib_events is append-only'; END $$;
CREATE TRIGGER etrib_events_no_change BEFORE UPDATE OR DELETE ON public.etrib_events FOR EACH ROW EXECUTE FUNCTION public.etrib_events_append_only();

-- 7. Account deletion that can be resumed after a partial failure.
CREATE TABLE public.account_deletions (
  user_id uuid PRIMARY KEY,
  email text CHECK (email IS NULL OR char_length(email) <= 320),
  requested_at timestamptz NOT NULL DEFAULT now(),
  auth_deleted_at timestamptz,
  completed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 200)
);
GRANT ALL ON public.account_deletions TO service_role;
ALTER TABLE public.account_deletions ENABLE ROW LEVEL SECURITY;