CREATE TABLE public.desk_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL,
  file_name text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 200),
  campaign_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT,
  total integer NOT NULL CHECK (total BETWEEN 1 AND 10000),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','DONE','CANCELLED')),
  informed_confirmed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid
);
CREATE INDEX desk_imports_app ON public.desk_imports (application_id, created_at DESC);
GRANT ALL ON public.desk_imports TO service_role;
ALTER TABLE public.desk_imports ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.desk_imports_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'desk_imports rows cannot be deleted'; END IF;
  IF NEW.application_id <> OLD.application_id OR NEW.created_by <> OLD.created_by OR NEW.file_name <> OLD.file_name
     OR NEW.total <> OLD.total OR NEW.created_at <> OLD.created_at OR NEW.informed_confirmed_at <> OLD.informed_confirmed_at
     OR NEW.campaign_id IS DISTINCT FROM OLD.campaign_id THEN
    RAISE EXCEPTION 'desk_imports content is frozen';
  END IF;
  IF OLD.status <> 'OPEN' AND NEW.status IS DISTINCT FROM OLD.status AND NOT (OLD.status = 'DONE' AND NEW.status = 'CANCELLED') THEN
    RAISE EXCEPTION 'desk_imports status can only move OPEN -> DONE/CANCELLED or DONE -> CANCELLED';
  END IF;
  IF OLD.status = 'CANCELLED' AND NEW.status = 'CANCELLED' AND (NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at) THEN
    RAISE EXCEPTION 'desk_imports cancellation is final';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER desk_imports_guard BEFORE UPDATE OR DELETE ON public.desk_imports FOR EACH ROW EXECUTE FUNCTION public.desk_imports_guard();
REVOKE ALL ON FUNCTION public.desk_imports_guard() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.desk_census ADD COLUMN import_id uuid REFERENCES public.desk_imports(id) ON DELETE RESTRICT;
CREATE INDEX desk_census_import ON public.desk_census (import_id) WHERE import_id IS NOT NULL;