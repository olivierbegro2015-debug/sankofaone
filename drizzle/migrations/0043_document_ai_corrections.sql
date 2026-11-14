-- CDC 02 · IA-2 : précontrôle IA des projets Word, décisions humaines et versions corrigées. Tout est en ajout seul.
CREATE TABLE public.document_prechecks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  record_id uuid NOT NULL REFERENCES public.records(id),
  document_id uuid NOT NULL REFERENCES public.documents(id),
  document_version integer NOT NULL,
  document_checksum text NOT NULL,
  requested_by uuid NOT NULL,
  requested_by_name text NOT NULL DEFAULT '',
  model text,
  prompt_version text NOT NULL,
  rules_version text NOT NULL,
  ai_status text NOT NULL CHECK (ai_status IN ('OK', 'UNAVAILABLE', 'BUDGET')),
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  duration_ms integer
);
GRANT ALL ON public.document_prechecks TO service_role;
ALTER TABLE public.document_prechecks ENABLE ROW LEVEL SECURITY;
CREATE INDEX document_prechecks_record_idx ON public.document_prechecks (record_id, created_at DESC);
CREATE TRIGGER document_prechecks_immutable BEFORE DELETE OR UPDATE ON public.document_prechecks FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE public.document_correction_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  precheck_id uuid NOT NULL REFERENCES public.document_prechecks(id),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  item_n integer NOT NULL CHECK (item_n BETWEEN 1 AND 100),
  decision text NOT NULL CHECK (decision IN ('ACCEPTED', 'REJECTED', 'ASK_CLIENT')),
  comment text NOT NULL CHECK (char_length(comment) BETWEEN 3 AND 1000),
  decided_by uuid NOT NULL,
  decided_by_name text NOT NULL DEFAULT ''
);
GRANT ALL ON public.document_correction_decisions TO service_role;
ALTER TABLE public.document_correction_decisions ENABLE ROW LEVEL SECURITY;
CREATE INDEX document_correction_decisions_precheck_idx ON public.document_correction_decisions (precheck_id, created_at);
CREATE TRIGGER document_correction_decisions_immutable BEFORE DELETE OR UPDATE ON public.document_correction_decisions FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE public.document_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  precheck_id uuid NOT NULL REFERENCES public.document_prechecks(id),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  record_id uuid NOT NULL REFERENCES public.records(id),
  source_document_id uuid NOT NULL REFERENCES public.documents(id),
  new_document_ids uuid[] NOT NULL,
  applied_items integer[] NOT NULL,
  skipped_items integer[] NOT NULL DEFAULT '{}',
  applied_by uuid NOT NULL,
  applied_by_name text NOT NULL DEFAULT '',
  idempotency_key text NOT NULL UNIQUE
);
GRANT ALL ON public.document_corrections TO service_role;
ALTER TABLE public.document_corrections ENABLE ROW LEVEL SECURITY;
CREATE INDEX document_corrections_record_idx ON public.document_corrections (record_id, created_at DESC);
CREATE TRIGGER document_corrections_immutable BEFORE DELETE OR UPDATE ON public.document_corrections FOR EACH ROW EXECUTE FUNCTION public.block_change();

-- Une version corrigée se rattache au dossier par sa propre origine.
ALTER TABLE public.record_documents DROP CONSTRAINT record_documents_link_source_check;
ALTER TABLE public.record_documents ADD CONSTRAINT record_documents_link_source_check CHECK (link_source = ANY (ARRAY['GENERATION'::text, 'RECORD_FIELD'::text, 'AUDIT_BACKFILL'::text, 'MANUAL'::text, 'CORRECTION'::text]));

COMMENT ON TABLE public.document_prechecks IS 'IA-2 : précontrôle d''un projet Word (règles + IA), propositions seulement ; ajout seul.';
COMMENT ON TABLE public.document_correction_decisions IS 'IA-2 : décision humaine nominative par proposition ; la dernière ligne fait foi ; ajout seul.';
COMMENT ON TABLE public.document_corrections IS 'IA-2 : nouvelle version Word + PDF créée à partir des seules propositions acceptées ; l''original reste intact.';