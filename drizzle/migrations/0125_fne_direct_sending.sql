CREATE TABLE public.fne_credentials (
  business_id uuid PRIMARY KEY,
  api_url text NOT NULL,
  key_ciphertext text NOT NULL,
  key_hint text NOT NULL,
  updated_by uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.fne_credentials TO service_role;
ALTER TABLE public.fne_credentials ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.fne_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  record_id uuid NOT NULL,
  status text NOT NULL,
  fne_reference text,
  verification_url text,
  warning text,
  http_status int,
  error_message text,
  sent_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fne_submissions_record ON public.fne_submissions(business_id, record_id, created_at DESC);
CREATE UNIQUE INDEX fne_submissions_one_success ON public.fne_submissions(record_id) WHERE status = 'SIGNED';
GRANT SELECT ON public.fne_submissions TO authenticated;
GRANT ALL ON public.fne_submissions TO service_role;
ALTER TABLE public.fne_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read" ON public.fne_submissions FOR SELECT TO authenticated USING (public.is_member(business_id));

CREATE OR REPLACE FUNCTION public.fne_submissions_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'fne_submissions are append-only'; END $$;
CREATE TRIGGER fne_submissions_no_change BEFORE UPDATE OR DELETE ON public.fne_submissions FOR EACH ROW EXECUTE FUNCTION public.fne_submissions_immutable();