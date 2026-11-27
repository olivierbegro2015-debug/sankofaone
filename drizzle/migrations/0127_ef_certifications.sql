CREATE TABLE public.financial_statement_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL UNIQUE,
  case_id uuid NOT NULL,
  business_id uuid NOT NULL,
  expert_name text NOT NULL CHECK (length(trim(expert_name)) >= 3),
  order_number text NOT NULL CHECK (length(trim(order_number)) >= 3),
  certified_on date NOT NULL,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.financial_statement_certifications TO authenticated;
GRANT ALL ON public.financial_statement_certifications TO service_role;
ALTER TABLE public.financial_statement_certifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read certifications" ON public.financial_statement_certifications FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = financial_statement_certifications.business_id AND m.user_id = auth.uid()));
CREATE TRIGGER ef_certifications_no_change BEFORE UPDATE OR DELETE ON public.financial_statement_certifications FOR EACH ROW EXECUTE FUNCTION public.block_change();