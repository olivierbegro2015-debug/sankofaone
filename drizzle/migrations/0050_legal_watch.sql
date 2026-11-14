CREATE TABLE public.legal_watch_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$' OR country = 'OHADA'),
  url text NOT NULL CHECK (url ~ '^https?://'),
  url_hash text NOT NULL UNIQUE,
  host text NOT NULL,
  found_title text NOT NULL DEFAULT '',
  found_snippet text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'COLLECTED' CHECK (status IN ('COLLECTED', 'PROCESSING', 'IGNORED', 'TO_SEND', 'SENT', 'FAILED')),
  attempts integer NOT NULL DEFAULT 0,
  title text,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  action jsonb NOT NULL DEFAULT '{}'::jsonb,
  category text,
  legal_forms text[] NOT NULL DEFAULT '{}',
  published_on date,
  confidence numeric,
  decision_reason text,
  ai_model text,
  rules_version text,
  error_code text,
  recipients integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX legal_watch_items_status_idx ON public.legal_watch_items (status, created_at);
CREATE INDEX legal_watch_items_country_idx ON public.legal_watch_items (country, sent_at DESC);
GRANT ALL ON public.legal_watch_items TO service_role;
ALTER TABLE public.legal_watch_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.legal_watch_countries (
  country text PRIMARY KEY CHECK (country ~ '^[A-Z]{2}$' OR country = 'OHADA'),
  last_collected_at timestamptz,
  last_found integer NOT NULL DEFAULT 0,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.legal_watch_countries TO service_role;
ALTER TABLE public.legal_watch_countries ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.legal_watch_state (
  id text PRIMARY KEY CHECK (id = 'main'),
  lease_until timestamptz,
  paused_reason text,
  paused_at timestamptz,
  last_run_at timestamptz,
  last_result jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.legal_watch_state TO service_role;
ALTER TABLE public.legal_watch_state ENABLE ROW LEVEL SECURITY;