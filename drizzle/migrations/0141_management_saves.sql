CREATE TABLE public.management_saves (
  user_id uuid NOT NULL,
  tool text NOT NULL CHECK (tool IN ('bank_rec','payslips','stock_moves','purchase_orders','leaves','crm_followups','pnri_followup')),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tool)
);
GRANT SELECT ON public.management_saves TO authenticated;
GRANT ALL ON public.management_saves TO service_role;
ALTER TABLE public.management_saves ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own management saves" ON public.management_saves FOR SELECT TO authenticated USING (auth.uid() = user_id);