CREATE TABLE public.business_passports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  recipient text NOT NULL CHECK (char_length(recipient) BETWEEN 2 AND 80),
  sections text[] NOT NULL CHECK (cardinality(sections) BETWEEN 1 AND 5 AND sections <@ ARRAY['company','identity','seat','obligations','official']::text[]),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  view_count integer NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  last_view_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.business_passports TO authenticated;
GRANT ALL ON public.business_passports TO service_role;
ALTER TABLE public.business_passports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read business passports" ON public.business_passports FOR SELECT TO authenticated USING (public.is_member(business_id));
CREATE INDEX business_passports_business_idx ON public.business_passports(business_id, created_at DESC);