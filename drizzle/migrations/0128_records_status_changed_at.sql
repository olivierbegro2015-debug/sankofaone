ALTER TABLE public.records ADD COLUMN IF NOT EXISTS status_changed_at timestamptz;
UPDATE public.records SET status_changed_at = updated_at WHERE status_changed_at IS NULL;
ALTER TABLE public.records ALTER COLUMN status_changed_at SET DEFAULT now();
CREATE OR REPLACE FUNCTION public.records_status_changed_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN NEW.status_changed_at := now();
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN NEW.status_changed_at := now();
  ELSE NEW.status_changed_at := OLD.status_changed_at;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS records_status_changed_at ON public.records;
CREATE TRIGGER records_status_changed_at BEFORE INSERT OR UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION public.records_status_changed_at();