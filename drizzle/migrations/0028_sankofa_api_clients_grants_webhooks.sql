-- Sankofa One API: third-party application keys, owner grants, signed webhooks and request log. Service role only.
CREATE TABLE public.api_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id text NOT NULL UNIQUE CHECK (public_id ~ '^app_[a-z0-9]{10}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  family text NOT NULL CHECK (family IN ('ADMINISTRATION','PAYMENT','FINANCE','PARTNER','MESSAGING','MOBILE')),
  contact_email text CHECK (char_length(contact_email) <= 160),
  countries text[] NOT NULL DEFAULT '{}',
  scopes text[] NOT NULL,
  key_prefix text NOT NULL UNIQUE CHECK (key_prefix ~ '^[a-z0-9]{8}$'),
  key_hash text NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  agreement_reference text CHECK (char_length(agreement_reference) <= 160),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','REVOKED')),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
GRANT ALL ON public.api_clients TO service_role;
ALTER TABLE public.api_clients ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.api_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.api_clients(id),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  granted_by uuid NOT NULL,
  scopes text[] NOT NULL CHECK (cardinality(scopes) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid
);
GRANT ALL ON public.api_grants TO service_role;
ALTER TABLE public.api_grants ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX api_grants_active_idx ON public.api_grants (client_id, business_id) WHERE revoked_at IS NULL;
CREATE INDEX api_grants_business_idx ON public.api_grants (business_id);

CREATE TABLE public.api_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.api_clients(id),
  url text NOT NULL CHECK (url ~ '^https://' AND char_length(url) <= 500),
  events text[] NOT NULL CHECK (cardinality(events) > 0),
  secret text NOT NULL CHECK (char_length(secret) >= 32),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','DISABLED')),
  last_seq bigint NOT NULL DEFAULT 0,
  failures integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.api_webhooks TO service_role;
ALTER TABLE public.api_webhooks ENABLE ROW LEVEL SECURITY;
CREATE INDEX api_webhooks_client_idx ON public.api_webhooks (client_id);

CREATE TABLE public.api_webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES public.api_webhooks(id) ON DELETE CASCADE,
  audit_seq bigint NOT NULL,
  event text NOT NULL,
  business_id uuid NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','DELIVERED','FAILED')),
  attempts integer NOT NULL DEFAULT 0,
  last_status integer,
  last_error text,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  UNIQUE (webhook_id, audit_seq)
);
GRANT ALL ON public.api_webhook_deliveries TO service_role;
ALTER TABLE public.api_webhook_deliveries ENABLE ROW LEVEL SECURITY;
CREATE INDEX api_webhook_deliveries_pending_idx ON public.api_webhook_deliveries (status, next_attempt_at);

CREATE TABLE public.api_request_log (
  id bigserial PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES public.api_clients(id),
  method text NOT NULL,
  route text NOT NULL CHECK (char_length(route) <= 120),
  status integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.api_request_log TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.api_request_log_id_seq TO service_role;
ALTER TABLE public.api_request_log ENABLE ROW LEVEL SECURITY;
CREATE INDEX api_request_log_client_idx ON public.api_request_log (client_id, created_at DESC);