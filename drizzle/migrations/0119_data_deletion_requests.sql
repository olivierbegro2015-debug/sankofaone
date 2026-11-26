CREATE TABLE public.data_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text,
  whatsapp text,
  channels text[] NOT NULL DEFAULT '{}',
  details text,
  lang text NOT NULL DEFAULT 'fr',
  status text NOT NULL DEFAULT 'RECEIVED_IDENTITY_TO_VERIFY',
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.data_deletion_requests TO service_role;
ALTER TABLE public.data_deletion_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX data_deletion_requests_ip_idx ON public.data_deletion_requests (ip_hash, created_at);