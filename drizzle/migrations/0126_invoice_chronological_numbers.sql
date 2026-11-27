CREATE TABLE public.invoice_counters (business_id uuid NOT NULL, year int NOT NULL, last_number int NOT NULL DEFAULT 0, PRIMARY KEY (business_id, year));
GRANT ALL ON public.invoice_counters TO service_role;
ALTER TABLE public.invoice_counters ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.next_invoice_number(_business uuid, _year int) RETURNS int LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.invoice_counters (business_id, year, last_number) VALUES (_business, _year, 1)
  ON CONFLICT (business_id, year) DO UPDATE SET last_number = public.invoice_counters.last_number + 1
  RETURNING last_number;
$$;
REVOKE ALL ON FUNCTION public.next_invoice_number(uuid, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_invoice_number(uuid, int) TO service_role;