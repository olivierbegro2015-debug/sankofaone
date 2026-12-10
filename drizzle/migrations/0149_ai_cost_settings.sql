CREATE TABLE public.ai_cost_settings (
  id text PRIMARY KEY DEFAULT 'main' CHECK (id = 'main'),
  input_usd_per_mtok numeric CHECK (input_usd_per_mtok IS NULL OR (input_usd_per_mtok >= 0 AND input_usd_per_mtok <= 1000)),
  output_usd_per_mtok numeric CHECK (output_usd_per_mtok IS NULL OR (output_usd_per_mtok >= 0 AND output_usd_per_mtok <= 1000)),
  user_cap_usd numeric CHECK (user_cap_usd IS NULL OR (user_cap_usd >= 0 AND user_cap_usd <= 100000)),
  feature_caps jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_cost_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_cost_settings FROM anon, authenticated;
GRANT ALL ON public.ai_cost_settings TO service_role;
CREATE INDEX IF NOT EXISTS ai_interactions_created_at_idx ON public.ai_interactions (created_at);