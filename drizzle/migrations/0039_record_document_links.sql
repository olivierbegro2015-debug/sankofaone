CREATE TABLE public.record_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  record_id uuid NOT NULL REFERENCES public.records(id),
  document_id uuid NOT NULL REFERENCES public.documents(id),
  role text NOT NULL CHECK (role IN ('GENERATED', 'CLIENT_PIECE', 'DEPOSIT_PROOF', 'OFFICIAL_PROOF')),
  link_source text NOT NULL CHECK (link_source IN ('GENERATION', 'RECORD_FIELD', 'AUDIT_BACKFILL')),
  field text NOT NULL DEFAULT '',
  generation_action text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (record_id, document_id, field)
);
COMMENT ON TABLE public.record_documents IS 'Append-only certain links between a dossier (records) and its documents. Never inferred from file names.';
CREATE INDEX record_documents_record_idx ON public.record_documents (record_id);
CREATE INDEX record_documents_document_idx ON public.record_documents (document_id);
CREATE INDEX record_documents_business_idx ON public.record_documents (business_id);

GRANT SELECT ON public.record_documents TO authenticated;
GRANT ALL ON public.record_documents TO service_role;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.record_documents FROM anon, authenticated;

ALTER TABLE public.record_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their dossier links" ON public.record_documents FOR SELECT TO authenticated USING (public.is_member(business_id));

-- Same business for the dossier, the document and the link.
CREATE OR REPLACE FUNCTION public.record_documents_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.records r WHERE r.id = NEW.record_id AND r.business_id = NEW.business_id)
     OR NOT EXISTS (SELECT 1 FROM public.documents d WHERE d.id = NEW.document_id AND d.business_id = NEW.business_id) THEN
    RAISE EXCEPTION 'record_documents: dossier and document must belong to the same business';
  END IF;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.record_documents_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER record_documents_same_business BEFORE INSERT ON public.record_documents FOR EACH ROW EXECUTE FUNCTION public.record_documents_guard();
CREATE TRIGGER record_documents_immutable BEFORE UPDATE OR DELETE ON public.record_documents FOR EACH ROW EXECUTE FUNCTION public.block_change();

-- Every document id stored in a formalization record field becomes a certain link (all write paths).
CREATE OR REPLACE FUNCTION public.link_record_field_documents()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.kind <> 'formalizations' OR jsonb_typeof(NEW.data) <> 'object' THEN RETURN NEW; END IF;
  INSERT INTO public.record_documents (business_id, record_id, document_id, role, link_source, field)
  SELECT NEW.business_id, NEW.id, d.id,
    CASE WHEN f.key = 'officialDocumentId' THEN 'OFFICIAL_PROOF'
         WHEN f.key = 'depositDocumentId' THEN 'DEPOSIT_PROOF'
         WHEN d.category = 'Formalisation' THEN 'GENERATED'
         ELSE 'CLIENT_PIECE' END,
    'RECORD_FIELD', f.key
  FROM jsonb_each_text(NEW.data) f
  JOIN public.documents d ON d.id::text = lower(f.value) AND d.business_id = NEW.business_id
  WHERE f.key ~ 'DocumentId$' AND f.value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ON CONFLICT (record_id, document_id, field) DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.link_record_field_documents() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER records_link_field_documents AFTER INSERT OR UPDATE OF data ON public.records FOR EACH ROW EXECUTE FUNCTION public.link_record_field_documents();

-- Backfill 1: document ids already stored in formalization record fields.
INSERT INTO public.record_documents (business_id, record_id, document_id, role, link_source, field)
SELECT r.business_id, r.id, d.id,
  CASE WHEN f.key = 'officialDocumentId' THEN 'OFFICIAL_PROOF'
       WHEN f.key = 'depositDocumentId' THEN 'DEPOSIT_PROOF'
       WHEN d.category = 'Formalisation' THEN 'GENERATED'
       ELSE 'CLIENT_PIECE' END,
  'RECORD_FIELD', f.key
FROM public.records r
CROSS JOIN LATERAL jsonb_each_text(CASE WHEN jsonb_typeof(r.data) = 'object' THEN r.data ELSE '{}'::jsonb END) f
JOIN public.documents d ON d.id::text = lower(f.value) AND d.business_id = r.business_id
WHERE r.kind = 'formalizations' AND f.key ~ 'DocumentId$' AND f.value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
ON CONFLICT (record_id, document_id, field) DO NOTHING;

-- Backfill 2: generated documents, from the append-only audit chain. A generation entry is linked only when the
-- previous non-generation entry of the same business is the submission of a formalization record of that
-- business, less than 60 seconds earlier (same request). Anything else stays unassigned.
WITH gen(action) AS (VALUES ('FORMALIZATION_DOSSIER_GENERATED'), ('CEPICI_DRAFT_GENERATED'), ('LIBRARY_DRAFT_GENERATED'), ('NATIONAL_DRAFT_GENERATED'), ('ENTREPRENANT_SUMMARY_GENERATED')),
g AS (
  SELECT a.business_id, a.action, a.target_id, a.created_at, p.action AS prev_action, p.target_id AS prev_target, p.created_at AS prev_at
  FROM public.audit a
  CROSS JOIN LATERAL (
    SELECT x.action, x.target_id, x.created_at FROM public.audit x
    WHERE x.business_id = a.business_id AND x.seq < a.seq AND x.action NOT IN (SELECT action FROM gen)
    ORDER BY x.seq DESC LIMIT 1
  ) p
  WHERE a.action IN (SELECT action FROM gen)
)
INSERT INTO public.record_documents (business_id, record_id, document_id, role, link_source, field, generation_action)
SELECT g.business_id, r.id, d.id, 'GENERATED', 'AUDIT_BACKFILL', '', g.action
FROM g
JOIN public.documents d ON d.id::text = g.target_id AND d.business_id = g.business_id
JOIN public.records r ON r.id::text = g.prev_target AND r.business_id = g.business_id AND r.kind = 'formalizations'
WHERE g.prev_action = 'FORMALIZATIONS_IN_REVIEW' AND g.created_at - g.prev_at < interval '60 seconds'
ON CONFLICT (record_id, document_id, field) DO NOTHING;