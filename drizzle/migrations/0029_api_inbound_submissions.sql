-- Prospects and dossiers sent by authorized partner applications. They stay in this quarantine area until the
-- person accepts them in Sankofa One; the payload is erased once copied into the account, refused, withdrawn or expired.
-- Service role only.
CREATE TABLE public.api_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.api_clients(id),
  kind text NOT NULL CHECK (kind IN ('LEAD','DOSSIER')),
  external_ref text NOT NULL CHECK (external_ref ~ '^[A-Za-z0-9_.:-]{1,64}$'),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  payload jsonb,
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  consent jsonb NOT NULL,
  claim_token_hash text NOT NULL UNIQUE CHECK (claim_token_hash ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED','ACCEPTED','REFUSED','WITHDRAWN','EXPIRED')),
  expires_at timestamptz NOT NULL,
  decided_at timestamptz,
  user_id uuid,
  business_id uuid,
  record_id uuid,
  progress_shared boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, external_ref),
  CHECK (status = 'RECEIVED' OR decided_at IS NOT NULL),
  CHECK (status = 'RECEIVED' OR payload IS NULL)
);
GRANT ALL ON public.api_submissions TO service_role;
ALTER TABLE public.api_submissions ENABLE ROW LEVEL SECURITY;
CREATE INDEX api_submissions_client_idx ON public.api_submissions (client_id, created_at);
CREATE INDEX api_submissions_pending_idx ON public.api_submissions (status, expires_at);

-- Evidence fields never change; a decision is final and only leaves RECEIVED once.
CREATE OR REPLACE FUNCTION public.api_submissions_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'api_submissions rows are kept as evidence'; END IF;
  IF NEW.id <> OLD.id OR NEW.client_id <> OLD.client_id OR NEW.kind <> OLD.kind OR NEW.external_ref <> OLD.external_ref
     OR NEW.country <> OLD.country OR NEW.payload_hash <> OLD.payload_hash OR NEW.consent <> OLD.consent
     OR NEW.claim_token_hash <> OLD.claim_token_hash OR NEW.created_at <> OLD.created_at OR NEW.expires_at <> OLD.expires_at THEN
    RAISE EXCEPTION 'api_submissions evidence fields are immutable';
  END IF;
  IF OLD.status <> 'RECEIVED' AND (NEW.status <> OLD.status OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.decided_at IS DISTINCT FROM OLD.decided_at) THEN
    RAISE EXCEPTION 'api_submissions decision is final';
  END IF;
  IF NEW.payload IS NOT NULL AND NEW.payload IS DISTINCT FROM OLD.payload THEN
    RAISE EXCEPTION 'api_submissions payload can only be erased';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.api_submissions_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER api_submissions_guard BEFORE UPDATE OR DELETE ON public.api_submissions
  FOR EACH ROW EXECUTE FUNCTION public.api_submissions_guard();

-- Append-only journal of what happened to each submission (no personal data).
CREATE TABLE public.api_submission_events (
  id bigserial PRIMARY KEY,
  submission_id uuid NOT NULL REFERENCES public.api_submissions(id),
  event text NOT NULL CHECK (event IN ('RECEIVED','VIEWED','ACCEPTED','REFUSED','WITHDRAWN','EXPIRED','PROGRESS_SHARED','REJECTED_INPUT')),
  actor text NOT NULL CHECK (actor IN ('PARTNER','PERSON','SYSTEM')),
  detail text CHECK (char_length(detail) <= 200),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.api_submission_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.api_submission_events_id_seq TO service_role;
ALTER TABLE public.api_submission_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX api_submission_events_submission_idx ON public.api_submission_events (submission_id);

CREATE OR REPLACE FUNCTION public.api_submission_events_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'api_submission_events is append-only'; END $$;
REVOKE ALL ON FUNCTION public.api_submission_events_append_only() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER api_submission_events_append_only BEFORE UPDATE OR DELETE ON public.api_submission_events
  FOR EACH ROW EXECUTE FUNCTION public.api_submission_events_append_only();