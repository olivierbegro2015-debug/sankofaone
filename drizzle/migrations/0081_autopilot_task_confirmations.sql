CREATE TABLE public.autopilot_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint GENERATED ALWAYS AS IDENTITY,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  task_key text NOT NULL CHECK (char_length(task_key) BETWEEN 3 AND 220),
  task_kind text NOT NULL CHECK (task_kind IN ('DOSSIER','FISCAL','LEGAL','INVOICE','PERMIT')),
  action text NOT NULL CHECK (action IN ('DONE','SNOOZED','REOPENED')),
  rules_version text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX autopilot_events_business ON public.autopilot_events (business_id, seq DESC);
GRANT ALL ON public.autopilot_events TO service_role;
ALTER TABLE public.autopilot_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.autopilot_events_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = OLD.business_id) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'autopilot_events is append-only';
END $$;
CREATE TRIGGER autopilot_events_append_only BEFORE UPDATE OR DELETE ON public.autopilot_events FOR EACH ROW EXECUTE FUNCTION public.autopilot_events_append_only();
REVOKE ALL ON FUNCTION public.autopilot_events_append_only() FROM PUBLIC, anon, authenticated;