CREATE TABLE public.financial_statement_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  country text NOT NULL,
  fiscal_year integer NOT NULL CHECK (fiscal_year BETWEEN 2000 AND 2100),
  sector text NOT NULL CHECK (sector IN ('NEGOCE','ARTISANAT','SERVICES','MIXTE')),
  turnover_ht bigint NOT NULL CHECK (turnover_ht >= 0),
  option_normal boolean NOT NULL DEFAULT false,
  regime text NOT NULL CHECK (regime IN ('SMT','NORMAL')),
  eligibility jsonb NOT NULL,
  rulepack_version text NOT NULL,
  status text NOT NULL DEFAULT 'BROUILLON' CHECK (status IN ('BROUILLON','DONNEES_EN_ATTENTE','PRECONTROLE','ANOMALIES_A_CORRIGER','PRET_POUR_REVUE','REVUE_COMPTABLE','VALIDE_PAR_PROFESSIONNEL','PRET_AU_DEPOT','TRANSMIS_SUR_PREUVE','ACCUSE_ARCHIVE','CORRECTIONS_DEMANDEES','ANNULE')),
  client_request_id text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revision integer NOT NULL DEFAULT 1,
  UNIQUE (business_id, client_request_id)
);
CREATE UNIQUE INDEX financial_statement_cases_one_open ON public.financial_statement_cases(business_id, fiscal_year) WHERE status <> 'ANNULE';
CREATE INDEX financial_statement_cases_business ON public.financial_statement_cases(business_id, fiscal_year DESC);
GRANT ALL ON public.financial_statement_cases TO service_role;
ALTER TABLE public.financial_statement_cases ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.financial_statement_cases_no_delete()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'financial statement cases are never deleted (cancel instead)';
END;
$$;
CREATE TRIGGER financial_statement_cases_no_delete BEFORE DELETE ON public.financial_statement_cases
  FOR EACH ROW EXECUTE FUNCTION public.financial_statement_cases_no_delete();