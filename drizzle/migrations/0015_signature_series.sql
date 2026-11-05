CREATE TABLE public.signature_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  document_id uuid NOT NULL,
  current_document_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','COMPLETED','CANCELLED')),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.signature_signers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.signature_requests(id) ON DELETE CASCADE,
  position int NOT NULL CHECK (position BETWEEN 1 AND 10),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 5 AND 200),
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING','SIGNED')),
  signed_at timestamptz,
  signed_document_id uuid,
  UNIQUE (request_id, position)
);
CREATE INDEX ON public.signature_requests(business_id);
GRANT SELECT ON public.signature_requests TO authenticated;
GRANT ALL ON public.signature_requests TO service_role;
GRANT SELECT ON public.signature_signers TO authenticated;
GRANT ALL ON public.signature_signers TO service_role;
ALTER TABLE public.signature_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signature_signers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read signature requests" ON public.signature_requests FOR SELECT TO authenticated USING (public.is_member(business_id));
CREATE POLICY "members read signers" ON public.signature_signers FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.signature_requests r WHERE r.id = request_id AND public.is_member(r.business_id)));
REVOKE SELECT (token_hash) ON public.signature_signers FROM authenticated;