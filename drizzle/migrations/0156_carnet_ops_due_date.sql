ALTER TABLE public.carnet_ops ADD COLUMN due_date date;
ALTER TABLE public.carnet_ops ADD CONSTRAINT carnet_ops_due_date_check CHECK (due_date IS NULL OR (kind = 'SALE' AND due_date >= op_date));
COMMENT ON COLUMN public.carnet_ops.due_date IS 'Vente à crédit : date à laquelle le client doit payer (facultatif).';