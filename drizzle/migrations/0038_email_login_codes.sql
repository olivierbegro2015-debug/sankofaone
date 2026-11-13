CREATE TABLE public.email_login_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_hash text NOT NULL,
  ip_hash text,
  user_id uuid,
  nonce_hash text NOT NULL,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_login_challenges_email_created ON public.email_login_challenges (email_hash, created_at DESC);
CREATE INDEX email_login_challenges_ip_created ON public.email_login_challenges (ip_hash, created_at DESC);
GRANT ALL ON public.email_login_challenges TO service_role;
ALTER TABLE public.email_login_challenges ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.email_login_challenges IS 'App-managed 6-digit e-mail sign-in codes (hashed, bound to the requesting browser). Service role only.';

-- Consumes one attempt atomically; a correct code is usable once and returns the account it belongs to.
CREATE OR REPLACE FUNCTION public.consume_email_login_challenge(p_id uuid, p_nonce_hash text, p_hash text)
RETURNS TABLE (ok boolean, exhausted boolean, user_id uuid)
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.email_login_challenges c
     SET attempts = c.attempts + 1,
         consumed_at = CASE WHEN c.code_hash = p_hash OR c.attempts + 1 >= c.max_attempts THEN now() ELSE NULL END,
         verified_at = CASE WHEN c.code_hash = p_hash THEN now() ELSE NULL END
   WHERE c.id = p_id AND c.nonce_hash = p_nonce_hash AND c.consumed_at IS NULL AND c.expires_at > now() AND c.attempts < c.max_attempts
  RETURNING (c.code_hash = p_hash), (c.code_hash <> p_hash AND c.attempts >= c.max_attempts), c.user_id;
$$;
REVOKE ALL ON FUNCTION public.consume_email_login_challenge(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_email_login_challenge(uuid, text, text) TO service_role;

-- Server-side lookup of the account owning an e-mail address (never exposed to browsers).
CREATE OR REPLACE FUNCTION public.auth_user_id_by_email(p_email text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id FROM auth.users u WHERE lower(u.email) = lower(trim(p_email)) AND u.deleted_at IS NULL LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.auth_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_user_id_by_email(text) TO service_role;