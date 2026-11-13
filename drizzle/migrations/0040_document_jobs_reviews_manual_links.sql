-- Manual, journaled attachment of an unassigned document by authorized staff.
ALTER TABLE public.record_documents DROP CONSTRAINT IF EXISTS record_documents_link_source_check;
ALTER TABLE public.record_documents ADD CONSTRAINT record_documents_link_source_check CHECK (link_source IN ('GENERATION', 'RECORD_FIELD', 'AUDIT_BACKFILL', 'MANUAL'));
ALTER TABLE public.record_documents ADD COLUMN IF NOT EXISTS linked_by uuid;
ALTER TABLE public.record_documents ADD COLUMN IF NOT EXISTS note text;

-- Tracked, idempotent production of dossier documents.
CREATE TABLE public.document_generation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  record_id uuid NOT NULL REFERENCES public.records(id),
  trigger text NOT NULL CHECK (trigger IN ('SUBMISSION', 'REGENERATION')),
  idempotency_key text NOT NULL UNIQUE,
  input_hash text NOT NULL,
  generator_version text NOT NULL,
  record_revision integer NOT NULL,
  state text NOT NULL CHECK (state IN ('PENDING', 'PROCESSING', 'GENERATED', 'VERIFIED', 'COMPLETED', 'FAILED')),
  attempts integer NOT NULL DEFAULT 0,
  document_ids uuid[] NOT NULL DEFAULT '{}',
  error_code text,
  error_message text,
  requested_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX document_generation_jobs_record_idx ON public.document_generation_jobs (record_id, created_at DESC);
CREATE INDEX document_generation_jobs_state_idx ON public.document_generation_jobs (state) WHERE state <> 'COMPLETED';
GRANT ALL ON public.document_generation_jobs TO service_role;
REVOKE ALL ON public.document_generation_jobs FROM anon, authenticated;
ALTER TABLE public.document_generation_jobs ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.document_generation_jobs IS 'Production jobs PENDING > PROCESSING > GENERATED > VERIFIED > COMPLETED, or FAILED (retryable). Server-only.';

-- Named internal review of a generated draft (never an administrative act). Append-only.
CREATE TABLE public.document_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  record_id uuid NOT NULL REFERENCES public.records(id),
  document_id uuid NOT NULL REFERENCES public.documents(id),
  document_version integer NOT NULL,
  document_checksum text NOT NULL,
  reviewer_id uuid NOT NULL,
  reviewer_name text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('APPROVED_INTERNAL', 'CHANGES_REQUESTED')),
  comment text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX document_reviews_document_idx ON public.document_reviews (document_id, created_at DESC);
CREATE INDEX document_reviews_record_idx ON public.document_reviews (record_id);
GRANT ALL ON public.document_reviews TO service_role;
REVOKE ALL ON public.document_reviews FROM anon, authenticated;
ALTER TABLE public.document_reviews ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER document_reviews_immutable BEFORE UPDATE OR DELETE ON public.document_reviews FOR EACH ROW EXECUTE FUNCTION public.block_change();