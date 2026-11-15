CREATE TABLE public.partner_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  application_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('DRAFT','PARTNER_SIGNED','COUNTERSIGNED')),
  parent_id uuid REFERENCES public.partner_contracts(id),
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  template_version text NOT NULL,
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  lang text NOT NULL CHECK (lang IN ('fr','en')),
  legal_basis text NOT NULL CHECK (legal_basis IN ('OHADA','NATIONAL')),
  storage_path text NOT NULL,
  checksum text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
  size integer NOT NULL CHECK (size > 0),
  signer_name text,
  signer_id uuid,
  signer_email text,
  signed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'DRAFT') = (parent_id IS NULL)),
  CHECK (kind = 'DRAFT' OR (signer_name IS NOT NULL AND signer_id IS NOT NULL AND signed_at IS NOT NULL))
);
CREATE UNIQUE INDEX partner_contracts_one_draft ON public.partner_contracts (user_id, fingerprint) WHERE kind = 'DRAFT';
CREATE UNIQUE INDEX partner_contracts_one_child ON public.partner_contracts (parent_id, kind) WHERE parent_id IS NOT NULL;
CREATE INDEX partner_contracts_user ON public.partner_contracts (user_id, created_at);
GRANT ALL ON public.partner_contracts TO service_role;
ALTER TABLE public.partner_contracts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER partner_contracts_immutable BEFORE UPDATE OR DELETE ON public.partner_contracts FOR EACH ROW EXECUTE FUNCTION public.block_change();
COMMENT ON TABLE public.partner_contracts IS 'Append-only partnership agreement versions (draft, partner-signed, countersigned). Engine-only access.';