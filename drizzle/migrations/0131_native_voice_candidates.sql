CREATE TABLE public.native_voice_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  lang text NOT NULL,
  pseudonym text NOT NULL,
  dialect text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  contact text,
  source text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'TO_CONTACT' CHECK (status IN ('TO_CONTACT','INTERVIEW','LANGUAGE_OK','SIGNED','REFUSED')),
  notes text NOT NULL DEFAULT '',
  speaker_id uuid REFERENCES public.native_voice_speakers(id),
  created_by uuid NOT NULL,
  created_by_name text NOT NULL DEFAULT ''
);
GRANT ALL ON public.native_voice_candidates TO service_role;
ALTER TABLE public.native_voice_candidates ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.native_voice_candidate_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'candidates cannot be deleted'; END IF;
  IF NEW.status IN ('SIGNED','REFUSED') THEN NEW.contact := NULL; END IF;
  IF NEW.status = 'SIGNED' AND NEW.speaker_id IS NULL THEN RAISE EXCEPTION 'signed candidate needs a speaker'; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('SIGNED','REFUSED') THEN RAISE EXCEPTION 'closed candidate'; END IF;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER native_voice_candidate_guard BEFORE INSERT OR UPDATE OR DELETE ON public.native_voice_candidates FOR EACH ROW EXECUTE FUNCTION public.native_voice_candidate_guard();