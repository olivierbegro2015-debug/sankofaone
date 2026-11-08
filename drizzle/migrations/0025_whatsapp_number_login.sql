-- Sign-up / sign-in with a WhatsApp number only. Service-role only; a challenge is bound to the
-- browser that requested it (nonce hash) and consumed atomically.
CREATE TABLE public.wa_identities (
  user_id uuid PRIMARY KEY,
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  phone_hash text NOT NULL UNIQUE,
  country text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);
GRANT ALL ON public.wa_identities TO service_role;
ALTER TABLE public.wa_identities ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.wa_login_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 text NOT NULL,
  phone_hash text NOT NULL,
  ip_hash text,
  country text,
  nonce_hash text NOT NULL,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  verified_at timestamptz,
  completed_at timestamptz,
  provider_message_id text,
  delivery_status text NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'accepted', 'sent', 'delivered', 'read', 'failed')),
  delivery_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wa_login_challenges_phone_created ON public.wa_login_challenges (phone_hash, created_at DESC);
CREATE INDEX wa_login_challenges_ip_created ON public.wa_login_challenges (ip_hash, created_at DESC);
CREATE UNIQUE INDEX wa_login_challenges_provider_msg ON public.wa_login_challenges (provider_message_id) WHERE provider_message_id IS NOT NULL;
GRANT ALL ON public.wa_login_challenges TO service_role;
ALTER TABLE public.wa_login_challenges ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.consume_wa_login_challenge(p_id uuid, p_nonce_hash text, p_hash text)
RETURNS TABLE (ok boolean, attempts integer, exhausted boolean)
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.wa_login_challenges c
     SET attempts = c.attempts + 1,
         consumed_at = CASE WHEN c.code_hash = p_hash OR c.attempts + 1 >= c.max_attempts THEN now() ELSE NULL END,
         verified_at = CASE WHEN c.code_hash = p_hash THEN now() ELSE NULL END
   WHERE c.id = p_id AND c.nonce_hash = p_nonce_hash AND c.consumed_at IS NULL AND c.expires_at > now() AND c.attempts < c.max_attempts
  RETURNING (c.code_hash = p_hash), c.attempts, (c.code_hash <> p_hash AND c.attempts >= c.max_attempts);
$$;
REVOKE ALL ON FUNCTION public.consume_wa_login_challenge(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_wa_login_challenge(uuid, text, text) TO service_role;

-- Completion (account creation or sign-in link) happens once per verified challenge.
CREATE OR REPLACE FUNCTION public.claim_wa_login_completion(p_id uuid, p_nonce_hash text)
RETURNS TABLE (phone_e164 text, phone_hash text, country text)
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.wa_login_challenges c SET completed_at = now()
   WHERE c.id = p_id AND c.nonce_hash = p_nonce_hash AND c.verified_at IS NOT NULL AND c.completed_at IS NULL AND c.verified_at > now() - interval '10 minutes'
  RETURNING c.phone_e164, c.phone_hash, c.country;
$$;
REVOKE ALL ON FUNCTION public.claim_wa_login_completion(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_wa_login_completion(uuid, text) TO service_role;