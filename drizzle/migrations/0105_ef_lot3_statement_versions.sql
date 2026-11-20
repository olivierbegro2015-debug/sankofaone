CREATE TABLE public.financial_statement_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.financial_statement_cases(id),
  business_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  regime text NOT NULL CHECK (regime IN ('SMT','NORMAL')),
  input_hash text NOT NULL CHECK (input_hash ~ '^[0-9a-f]{64}$'),
  generator_version text NOT NULL,
  grid_source text NOT NULL,
  source_ids uuid[] NOT NULL DEFAULT '{}',
  statements jsonb NOT NULL,
  checks_summary jsonb NOT NULL,
  pdf_path text NOT NULL,
  pdf_sha256 text NOT NULL CHECK (pdf_sha256 ~ '^[0-9a-f]{64}$'),
  xlsx_path text NOT NULL,
  xlsx_sha256 text NOT NULL CHECK (xlsx_sha256 ~ '^[0-9a-f]{64}$'),
  client_request_id text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (case_id, version),
  UNIQUE (case_id, input_hash, generator_version),
  UNIQUE (case_id, client_request_id)
);
CREATE INDEX financial_statement_versions_business_idx ON public.financial_statement_versions (business_id, created_at DESC);
COMMENT ON TABLE public.financial_statement_versions IS 'États financiers produits (projets non validés), une ligne par version ; jamais modifiés ni supprimés.';

GRANT SELECT ON public.financial_statement_versions TO authenticated;
GRANT ALL ON public.financial_statement_versions TO service_role;
ALTER TABLE public.financial_statement_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read statement versions" ON public.financial_statement_versions
  FOR SELECT TO authenticated USING (public.is_member(business_id));

CREATE OR REPLACE FUNCTION public.financial_statement_versions_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  RAISE EXCEPTION 'Une version des états ne se modifie pas : produis une nouvelle version.';
END $$;
CREATE TRIGGER financial_statement_versions_no_change BEFORE UPDATE OR DELETE ON public.financial_statement_versions
  FOR EACH ROW EXECUTE FUNCTION public.financial_statement_versions_immutable();