-- États financiers lot 2 : sources importées (balance N, balance N-1, grand livre), fichiers d'origine conservés. Ajouts seulement.
ALTER TABLE public.financial_statement_cases ADD COLUMN IF NOT EXISTS first_fiscal_year boolean NOT NULL DEFAULT false;

CREATE TABLE public.financial_statement_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.financial_statement_cases(id),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  kind text NOT NULL CHECK (kind IN ('BALANCE_N','BALANCE_N1','GRAND_LIVRE')),
  file_name text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 200),
  file_format text NOT NULL CHECK (file_format IN ('CSV','XLSX')),
  file_sha256 text NOT NULL CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
  file_size integer NOT NULL CHECK (file_size > 0),
  storage_path text NOT NULL,
  encoding text,
  column_map jsonb NOT NULL,
  line_count integer NOT NULL CHECK (line_count >= 0),
  skipped_rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  totals jsonb NOT NULL,
  lines jsonb NOT NULL,
  import_version text NOT NULL,
  client_request_id text NOT NULL CHECK (client_request_id ~ '^[A-Za-z0-9-]{8,64}$'),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (case_id, kind, file_sha256),
  UNIQUE (case_id, client_request_id)
);
GRANT ALL ON public.financial_statement_sources TO service_role;
ALTER TABLE public.financial_statement_sources ENABLE ROW LEVEL SECURITY;
CREATE INDEX financial_statement_sources_case_idx ON public.financial_statement_sources (case_id, kind, created_at DESC);

CREATE OR REPLACE FUNCTION public.financial_statement_sources_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Une source importée ne se modifie pas : importe une nouvelle version.';
END $$;
CREATE TRIGGER financial_statement_sources_immutable BEFORE UPDATE OR DELETE ON public.financial_statement_sources FOR EACH ROW EXECUTE FUNCTION public.financial_statement_sources_immutable();
