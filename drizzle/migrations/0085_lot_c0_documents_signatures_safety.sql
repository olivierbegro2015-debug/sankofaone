ALTER TABLE public.signature_signers ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.signature_signers ADD COLUMN IF NOT EXISTS revoked_at timestamptz;
ALTER TABLE public.signature_signers ADD COLUMN IF NOT EXISTS claimed_at timestamptz;
UPDATE public.signature_signers s SET expires_at = greatest(r.created_at + interval '30 days', now() + interval '7 days')
FROM public.signature_requests r WHERE r.id = s.request_id AND s.status = 'WAITING' AND s.expires_at IS NULL;

ALTER TABLE public.etrib_transmissions ADD COLUMN IF NOT EXISTS send_claimed_at timestamptz;

CREATE TABLE IF NOT EXISTS public.signature_review_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  document_id uuid NOT NULL REFERENCES public.documents(id),
  document_version integer NOT NULL,
  document_checksum text NOT NULL CHECK (document_checksum ~ '^[0-9a-f]{64}$'),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 10 AND 500),
  granted_by uuid NOT NULL,
  granted_by_name text NOT NULL DEFAULT '' CHECK (char_length(granted_by_name) <= 160),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.signature_review_exceptions TO service_role;
ALTER TABLE public.signature_review_exceptions ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS signature_review_exceptions_doc ON public.signature_review_exceptions (document_id);
CREATE OR REPLACE FUNCTION public.signature_review_exceptions_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'signature_review_exceptions is append-only'; END; $$;
DROP TRIGGER IF EXISTS signature_review_exceptions_no_change ON public.signature_review_exceptions;
CREATE TRIGGER signature_review_exceptions_no_change BEFORE UPDATE OR DELETE ON public.signature_review_exceptions FOR EACH ROW EXECUTE FUNCTION public.signature_review_exceptions_immutable();

CREATE OR REPLACE FUNCTION public.document_storage_self_check()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  out jsonb := '[]'::jsonb;
  r record;
BEGIN
  FOR r IN SELECT policyname, cmd FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND cmd IN ('UPDATE', 'DELETE', 'ALL') LOOP
    out := out || jsonb_build_object('level', 'ALERT', 'key', 'storage_write_policy', 'label', 'Règle permettant de remplacer ou d’effacer des fichiers', 'detail', r.policyname || ' : ' || r.cmd);
  END LOOP;
  SELECT count(*) AS n INTO r FROM storage.objects o
    WHERE o.bucket_id = 'documents' AND o.created_at < now() - interval '1 hour'
      AND NOT EXISTS (SELECT 1 FROM public.documents d WHERE d.storage_path = o.name)
      AND NOT EXISTS (SELECT 1 FROM public.partner_contracts p WHERE p.storage_path = o.name);
  IF r.n > 0 THEN out := out || jsonb_build_object('level', 'WARN', 'key', 'orphan_files', 'label', 'Fichiers stockés sans fiche (gardés, à examiner)', 'detail', r.n::text); END IF;
  SELECT count(*) AS n INTO r FROM public.documents d
    WHERE d.created_at < now() - interval '1 hour'
      AND NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'documents' AND o.name = d.storage_path);
  IF r.n > 0 THEN out := out || jsonb_build_object('level', 'ALERT', 'key', 'missing_files', 'label', 'Documents dont le fichier a disparu', 'detail', r.n::text); END IF;
  RETURN out;
END;
$$;
REVOKE ALL ON FUNCTION public.document_storage_self_check() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.document_storage_self_check() TO service_role;