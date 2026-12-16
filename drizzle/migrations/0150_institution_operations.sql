CREATE TABLE public.institution_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country text NOT NULL DEFAULT 'CI' CHECK (country ~ '^[A-Z]{2}$'),
  institution_id text NOT NULL CHECK (char_length(institution_id) BETWEEN 1 AND 40),
  action text NOT NULL CHECK (action IN ('PREPARE','TRANSMIT','TRACK','RETRIEVE','PAYMENT','REMINDER','REMINDER_DONE','INFORM')),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 2 AND 120),
  reference text NOT NULL DEFAULT '' CHECK (char_length(reference) <= 120),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 600),
  amount_fcfa integer CHECK (amount_fcfa IS NULL OR (amount_fcfa > 0 AND amount_fcfa <= 100000000)),
  due_on date,
  closes uuid REFERENCES public.institution_operations(id),
  created_by uuid NOT NULL,
  created_by_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((action = 'PAYMENT') = (amount_fcfa IS NOT NULL)),
  CHECK ((action = 'REMINDER') = (due_on IS NOT NULL)),
  CHECK ((action = 'REMINDER_DONE') = (closes IS NOT NULL))
);
CREATE INDEX institution_operations_inst_idx ON public.institution_operations (country, institution_id, created_at DESC);
CREATE UNIQUE INDEX institution_operations_closes_idx ON public.institution_operations (closes) WHERE closes IS NOT NULL;
ALTER TABLE public.institution_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.institution_operations FROM anon, authenticated;
GRANT SELECT, INSERT ON public.institution_operations TO service_role;
CREATE OR REPLACE FUNCTION public.institution_operations_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'institution_operations is append-only';
END $$;
CREATE TRIGGER institution_operations_no_change BEFORE UPDATE OR DELETE ON public.institution_operations
  FOR EACH ROW EXECUTE FUNCTION public.institution_operations_append_only();
COMMENT ON TABLE public.institution_operations IS 'Back-office journal of what staff did with an administration. Internal trace only: never a filing, payment or official proof.';