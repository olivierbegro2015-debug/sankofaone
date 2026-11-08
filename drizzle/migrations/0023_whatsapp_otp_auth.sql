-- WhatsApp-first authentication (SANKOFA-ONE-AUTH-WA-001): additive tables, service-role only.
CREATE TABLE public.auth_factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('whatsapp', 'totp', 'passkey')),
  phone_e164 text CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  phone_hash text,
  country text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  verified_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX auth_factors_one_active_kind ON public.auth_factors (user_id, kind) WHERE status = 'active';
CREATE UNIQUE INDEX auth_factors_phone_one_account ON public.auth_factors (phone_hash) WHERE status = 'active' AND phone_hash IS NOT NULL;
GRANT ALL ON public.auth_factors TO service_role;
ALTER TABLE public.auth_factors ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.auth_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('enroll', 'signin', 'change_old', 'change_new', 'revoke')),
  session_id text,
  channel text NOT NULL DEFAULT 'whatsapp' CHECK (channel IN ('whatsapp')),
  phone_e164 text NOT NULL,
  phone_hash text NOT NULL,
  ip_hash text,
  country text,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  provider_message_id text,
  delivery_status text NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'accepted', 'sent', 'delivered', 'read', 'failed')),
  delivery_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_challenges_user_created ON public.auth_challenges (user_id, created_at DESC);
CREATE INDEX auth_challenges_phone_created ON public.auth_challenges (phone_hash, created_at DESC);
CREATE INDEX auth_challenges_ip_created ON public.auth_challenges (ip_hash, created_at DESC);
CREATE UNIQUE INDEX auth_challenges_provider_msg ON public.auth_challenges (provider_message_id) WHERE provider_message_id IS NOT NULL;
GRANT ALL ON public.auth_challenges TO service_role;
ALTER TABLE public.auth_challenges ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.auth_security_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid,
  subject_hash text,
  event text NOT NULL,
  result text NOT NULL,
  error_category text,
  flags jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_security_events_user_created ON public.auth_security_events (user_id, created_at DESC);
GRANT ALL ON public.auth_security_events TO service_role;
ALTER TABLE public.auth_security_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.message_usage (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  period date NOT NULL,
  country text NOT NULL,
  provider text NOT NULL,
  category text NOT NULL,
  sent integer NOT NULL DEFAULT 0,
  delivered integer NOT NULL DEFAULT 0,
  failed integer NOT NULL DEFAULT 0,
  cost_estimate numeric,
  UNIQUE (period, country, provider, category)
);
GRANT ALL ON public.message_usage TO service_role;
ALTER TABLE public.message_usage ENABLE ROW LEVEL SECURITY;

-- Business settings per channel (activation, countries, lifetime, caps, test mode); no row = channel off.
CREATE TABLE public.auth_channel_settings (
  channel text PRIMARY KEY CHECK (channel IN ('whatsapp')),
  enabled boolean NOT NULL DEFAULT false,
  countries text[] NOT NULL DEFAULT ARRAY['CI']::text[],
  code_ttl_seconds integer NOT NULL DEFAULT 300 CHECK (code_ttl_seconds BETWEEN 60 AND 900),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 10),
  monthly_message_cap integer NOT NULL DEFAULT 2000 CHECK (monthly_message_cap >= 0),
  test_mode boolean NOT NULL DEFAULT true,
  test_numbers text[] NOT NULL DEFAULT ARRAY[]::text[],
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.auth_channel_settings TO service_role;
ALTER TABLE public.auth_channel_settings ENABLE ROW LEVEL SECURITY;

-- Which second step a verified session passed (SMS rows keep the default).
ALTER TABLE public.sms_verified_sessions ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'sms';

-- Atomic code check: one statement increments attempts and consumes the challenge on success or exhaustion.
CREATE OR REPLACE FUNCTION public.consume_auth_challenge(p_id uuid, p_user uuid, p_hash text)
RETURNS TABLE (ok boolean, attempts integer, exhausted boolean)
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.auth_challenges c
     SET attempts = c.attempts + 1,
         consumed_at = CASE WHEN c.code_hash = p_hash OR c.attempts + 1 >= c.max_attempts THEN now() ELSE NULL END
   WHERE c.id = p_id AND c.user_id = p_user AND c.consumed_at IS NULL AND c.expires_at > now() AND c.attempts < c.max_attempts
  RETURNING (c.code_hash = p_hash), c.attempts, (c.code_hash <> p_hash AND c.attempts >= c.max_attempts);
$$;
REVOKE ALL ON FUNCTION public.consume_auth_challenge(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_auth_challenge(uuid, uuid, text) TO service_role;

-- Counts one sent / delivered / failed message for the monthly budget view.
CREATE OR REPLACE FUNCTION public.bump_message_usage(p_country text, p_provider text, p_category text, p_field text)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.message_usage (period, country, provider, category, sent, delivered, failed)
  VALUES (date_trunc('month', now())::date, coalesce(p_country, '??'), p_provider, p_category,
          (p_field = 'sent')::int, (p_field = 'delivered')::int, (p_field = 'failed')::int)
  ON CONFLICT (period, country, provider, category) DO UPDATE
    SET sent = public.message_usage.sent + (p_field = 'sent')::int,
        delivered = public.message_usage.delivered + (p_field = 'delivered')::int,
        failed = public.message_usage.failed + (p_field = 'failed')::int;
END;
$$;
REVOKE ALL ON FUNCTION public.bump_message_usage(text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bump_message_usage(text, text, text, text) TO service_role;