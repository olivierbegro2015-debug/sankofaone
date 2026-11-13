-- CDC-SKO-2026-02 IA-1 : trace minimisée de chaque tour de l'assistant (aucun contenu de message, aucune donnée personnelle).
CREATE TABLE public.ai_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL,
  business_id uuid NULL,
  channel text NOT NULL DEFAULT 'web' CHECK (channel IN ('web', 'whatsapp', 'voice', 'backoffice')),
  feature text NOT NULL DEFAULT 'assistant',
  country text NULL CHECK (country IS NULL OR country ~ '^[A-Z]{2}$'),
  lang text NULL,
  intent text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('ANSWERED', 'REFUSED', 'DENIED', 'BUDGET', 'ERROR')),
  refusal text NULL,
  model text NULL,
  prompt_version text NOT NULL,
  rules_version text NOT NULL,
  tools text[] NOT NULL DEFAULT '{}',
  source_ids text[] NOT NULL DEFAULT '{}',
  uncertainty boolean NOT NULL DEFAULT false,
  redactions integer NOT NULL DEFAULT 0 CHECK (redactions >= 0),
  duration_ms integer NULL CHECK (duration_ms IS NULL OR duration_ms >= 0),
  input_tokens integer NULL,
  output_tokens integer NULL
);
COMMENT ON TABLE public.ai_interactions IS 'Trace IA minimisée (version modèle/règles, outils, sources, résultat). Aucun texte de conversation. Purge à 180 jours.';
GRANT ALL ON public.ai_interactions TO service_role;
ALTER TABLE public.ai_interactions ENABLE ROW LEVEL SECURITY;
CREATE INDEX ai_interactions_created_idx ON public.ai_interactions (created_at DESC);
CREATE INDEX ai_interactions_user_idx ON public.ai_interactions (user_id, created_at DESC);