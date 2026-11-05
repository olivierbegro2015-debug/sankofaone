CREATE TABLE public.document_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  document_id uuid NOT NULL REFERENCES public.documents(id),
  recipient text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  max_downloads integer NOT NULL DEFAULT 5,
  download_count integer NOT NULL DEFAULT 0,
  revoked_at timestamptz,
  last_access_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.document_shares TO authenticated;
GRANT ALL ON public.document_shares TO service_role;
ALTER TABLE public.document_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read document shares" ON public.document_shares FOR SELECT TO authenticated USING (public.is_member(business_id));
CREATE INDEX document_shares_business_idx ON public.document_shares(business_id);