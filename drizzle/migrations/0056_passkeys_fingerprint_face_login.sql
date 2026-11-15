CREATE TABLE public.passkey_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  rp_id text NOT NULL CHECK (char_length(rp_id) BETWEEN 1 AND 253),
  credential_id text NOT NULL CHECK (credential_id ~ '^[A-Za-z0-9_-]{16,1400}$'),
  public_key text NOT NULL CHECK (public_key ~ '^[A-Za-z0-9_-]{16,2000}$'),
  counter bigint NOT NULL DEFAULT 0 CHECK (counter >= 0),
  transports text[] NOT NULL DEFAULT '{}',
  device_type text NOT NULL DEFAULT 'singleDevice' CHECK (device_type IN ('singleDevice','multiDevice')),
  backed_up boolean NOT NULL DEFAULT false,
  label text NOT NULL DEFAULT '' CHECK (char_length(label) <= 60),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
CREATE UNIQUE INDEX passkey_credentials_rp_credential ON public.passkey_credentials (rp_id, credential_id);
CREATE INDEX passkey_credentials_user_active ON public.passkey_credentials (user_id) WHERE status = 'active';
GRANT ALL ON public.passkey_credentials TO service_role;
ALTER TABLE public.passkey_credentials ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.passkey_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  purpose text NOT NULL CHECK (purpose IN ('register','login')),
  rp_id text NOT NULL CHECK (char_length(rp_id) BETWEEN 1 AND 253),
  origin text NOT NULL CHECK (char_length(origin) <= 300),
  challenge text NOT NULL CHECK (challenge ~ '^[A-Za-z0-9_-]{16,200}$'),
  session_id text,
  ip_hash text,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  grant_hash text,
  grant_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX passkey_challenges_ip_recent ON public.passkey_challenges (ip_hash, created_at);
CREATE INDEX passkey_challenges_user_recent ON public.passkey_challenges (user_id, created_at);
GRANT ALL ON public.passkey_challenges TO service_role;
ALTER TABLE public.passkey_challenges ENABLE ROW LEVEL SECURITY;

-- One-shot consumption: a challenge can be used once, before it expires, for its own purpose.
CREATE OR REPLACE FUNCTION public.consume_passkey_challenge(_id uuid, _purpose text)
RETURNS TABLE (challenge text, user_id uuid, rp_id text, origin text, session_id text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.passkey_challenges c
     SET consumed_at = now()
   WHERE c.id = _id AND c.purpose = _purpose AND c.consumed_at IS NULL AND c.expires_at > now()
  RETURNING c.challenge, c.user_id, c.rp_id, c.origin, c.session_id;
$$;
REVOKE ALL ON FUNCTION public.consume_passkey_challenge(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_passkey_challenge(uuid, text) TO service_role;