CREATE TABLE public.sms_second_factors (
  user_id uuid PRIMARY KEY,
  phone text NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  enabled boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.sms_second_factors TO service_role;
ALTER TABLE public.sms_second_factors ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.sms_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('enroll', 'signin', 'disable')),
  phone text NOT NULL,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sms_codes_user_created_idx ON public.sms_codes (user_id, created_at DESC);
GRANT ALL ON public.sms_codes TO service_role;
ALTER TABLE public.sms_codes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.sms_verified_sessions (
  session_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sms_verified_sessions_user_idx ON public.sms_verified_sessions (user_id);
GRANT ALL ON public.sms_verified_sessions TO service_role;
ALTER TABLE public.sms_verified_sessions ENABLE ROW LEVEL SECURITY;