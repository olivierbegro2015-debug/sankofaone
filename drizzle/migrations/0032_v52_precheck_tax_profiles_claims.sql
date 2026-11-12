CREATE TABLE public.precheck_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  record_id uuid NOT NULL,
  rules_version text NOT NULL CHECK (char_length(rules_version) <= 60),
  state text NOT NULL CHECK (state IN ('DRAFT','INCOMPLETE','REVIEW_REQUIRED','READY_INTERNAL','BLOCKED')),
  anomalies jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(anomalies) = 'array' AND jsonb_array_length(anomalies) <= 100),
  trigger text NOT NULL DEFAULT 'MANUAL' CHECK (trigger IN ('MANUAL','SUBMISSION','EXPORT')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.precheck_runs TO service_role;
ALTER TABLE public.precheck_runs ENABLE ROW LEVEL SECURITY;
CREATE INDEX precheck_runs_record_idx ON public.precheck_runs (record_id, created_at DESC);
CREATE INDEX precheck_runs_business_idx ON public.precheck_runs (business_id, created_at DESC);

CREATE TABLE public.tax_profiles (
  business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  taxpayer_id text CHECK (taxpayer_id IS NULL OR char_length(taxpayer_id) BETWEEN 3 AND 60),
  tax_regime text CHECK (tax_regime IS NULL OR char_length(tax_regime) <= 120),
  tax_center text CHECK (tax_center IS NULL OR char_length(tax_center) <= 160),
  effective_on date,
  evidence_document_id uuid,
  status text NOT NULL DEFAULT 'NOT_SET' CHECK (status IN ('NOT_SET','IN_PROGRESS','VALIDATED','TO_REVIEW')),
  review_note text CHECK (review_note IS NULL OR char_length(review_note) <= 2000),
  review_source text CHECK (review_source IS NULL OR char_length(review_source) <= 1000),
  submitted_by uuid,
  submitted_at timestamptz,
  reviewed_by uuid,
  reviewed_at timestamptz,
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.tax_profiles TO service_role;
ALTER TABLE public.tax_profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.tax_profile_events (
  id bigserial PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  status text NOT NULL,
  snapshot jsonb NOT NULL,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.tax_profile_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.tax_profile_events_id_seq TO service_role;
ALTER TABLE public.tax_profile_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX tax_profile_events_business_idx ON public.tax_profile_events (business_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.tax_profile_events_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = OLD.business_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'tax profile history is append-only';
END $$;
CREATE TRIGGER tax_profile_events_no_update BEFORE UPDATE ON public.tax_profile_events FOR EACH ROW EXECUTE FUNCTION public.tax_profile_events_immutable();

CREATE INDEX records_claim_reference_key_idx ON public.records ((data->>'referenceKey')) WHERE kind = 'formalizations' AND data ? 'referenceKey';