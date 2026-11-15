ALTER TABLE public.business_passports DROP CONSTRAINT business_passports_sections_check;
ALTER TABLE public.business_passports ADD CONSTRAINT business_passports_sections_check CHECK (cardinality(sections) BETWEEN 1 AND 8 AND sections <@ ARRAY['company','identity','seat','obligations','official','activity','documents','history']::text[]);
ALTER TABLE public.business_passports ADD COLUMN IF NOT EXISTS reason text;
ALTER TABLE public.business_passports ADD CONSTRAINT business_passports_reason_check CHECK (reason IS NULL OR reason IN ('CLIENT','SUPPLIER','PARTNER','LANDLORD','TENDER','FINANCING','OTHER'));
COMMENT ON COLUMN public.business_passports.reason IS 'Finalité choisie par le dirigeant (PASSPORT PLUS). NULL = lien créé avant la finalité.';

CREATE TABLE public.business_passport_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint GENERATED ALWAYS AS IDENTITY,
  passport_id uuid NOT NULL REFERENCES public.business_passports(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  event text NOT NULL CHECK (event IN ('VIEW','DOWNLOAD')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX business_passport_events_passport ON public.business_passport_events (passport_id, seq DESC);
GRANT ALL ON public.business_passport_events TO service_role;
ALTER TABLE public.business_passport_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.business_passport_events_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.business_passports WHERE id = OLD.passport_id) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'business_passport_events is append-only';
END $$;
CREATE TRIGGER business_passport_events_append_only BEFORE UPDATE OR DELETE ON public.business_passport_events FOR EACH ROW EXECUTE FUNCTION public.business_passport_events_append_only();
REVOKE ALL ON FUNCTION public.business_passport_events_append_only() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.document_lineage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  document_id uuid NOT NULL,
  parent_document_id uuid NOT NULL,
  relation text NOT NULL CHECK (relation IN ('SIGNED','CORRECTED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (document_id <> parent_document_id),
  UNIQUE (document_id, parent_document_id)
);
CREATE INDEX document_lineage_parent ON public.document_lineage (parent_document_id);
GRANT ALL ON public.document_lineage TO service_role;
ALTER TABLE public.document_lineage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.document_lineage_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = OLD.business_id) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'document_lineage is append-only';
END $$;
CREATE TRIGGER document_lineage_append_only BEFORE UPDATE OR DELETE ON public.document_lineage FOR EACH ROW EXECUTE FUNCTION public.document_lineage_append_only();
REVOKE ALL ON FUNCTION public.document_lineage_append_only() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.document_lineage_from_signature() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.current_document_id IS DISTINCT FROM OLD.current_document_id AND NEW.current_document_id IS NOT NULL AND OLD.current_document_id IS NOT NULL THEN
    INSERT INTO public.document_lineage (business_id, document_id, parent_document_id, relation)
    VALUES (NEW.business_id, NEW.current_document_id, OLD.current_document_id, 'SIGNED') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER document_lineage_from_signature AFTER UPDATE OF current_document_id ON public.signature_requests FOR EACH ROW EXECUTE FUNCTION public.document_lineage_from_signature();
REVOKE ALL ON FUNCTION public.document_lineage_from_signature() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.document_lineage_from_correction() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.document_lineage (business_id, document_id, parent_document_id, relation)
  SELECT NEW.business_id, d, NEW.source_document_id, 'CORRECTED' FROM unnest(NEW.new_document_ids) AS d WHERE d <> NEW.source_document_id
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER document_lineage_from_correction AFTER INSERT ON public.document_corrections FOR EACH ROW EXECUTE FUNCTION public.document_lineage_from_correction();
REVOKE ALL ON FUNCTION public.document_lineage_from_correction() FROM PUBLIC, anon, authenticated;

INSERT INTO public.document_lineage (business_id, document_id, parent_document_id, relation)
SELECT c.business_id, d, c.source_document_id, 'CORRECTED' FROM public.document_corrections c, unnest(c.new_document_ids) AS d WHERE d <> c.source_document_id
ON CONFLICT DO NOTHING;
INSERT INTO public.document_lineage (business_id, document_id, parent_document_id, relation)
SELECT business_id, signed_document_id, parent, 'SIGNED' FROM (
  SELECT r.business_id, s.signed_document_id, COALESCE(lag(s.signed_document_id) OVER (PARTITION BY s.request_id ORDER BY s.position), r.document_id) AS parent
  FROM public.signature_signers s JOIN public.signature_requests r ON r.id = s.request_id WHERE s.signed_document_id IS NOT NULL
) x WHERE parent IS NOT NULL AND parent <> signed_document_id
ON CONFLICT DO NOTHING;

ALTER TABLE public.autopilot_events DROP CONSTRAINT autopilot_events_task_kind_check;
ALTER TABLE public.autopilot_events ADD CONSTRAINT autopilot_events_task_kind_check CHECK (task_kind IN ('DOSSIER','FISCAL','LEGAL','INVOICE','PERMIT','COACH'));