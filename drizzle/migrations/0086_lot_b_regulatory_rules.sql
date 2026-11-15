-- Lot B (F21) : règles versionnées, deux personnes, cas témoins, règle appliquée gardée par dossier, second relecteur désigné.
CREATE TABLE IF NOT EXISTS public.regulatory_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_key text NOT NULL UNIQUE CHECK (rule_key ~ '^[a-z0-9][a-z0-9._-]{2,79}$'),
  country text NOT NULL CHECK (country ~ '^([A-Z]{2}|OHADA)$'),
  authority text NOT NULL CHECK (char_length(authority) BETWEEN 2 AND 160),
  category text NOT NULL CHECK (category IN ('corporate_change','contract','formalization','tax','other')),
  legal_form text CHECK (legal_form IS NULL OR char_length(legal_form) BETWEEN 1 AND 40),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  sensitive boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.regulatory_rules TO service_role;
ALTER TABLE public.regulatory_rules ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER regulatory_rules_immutable BEFORE UPDATE OR DELETE ON public.regulatory_rules FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE IF NOT EXISTS public.regulatory_rule_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid NOT NULL REFERENCES public.regulatory_rules(id),
  version integer NOT NULL CHECK (version >= 1),
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','IN_REVIEW','APPROVED','PUBLISHED','RETIRED')),
  body jsonb NOT NULL,
  cases jsonb NOT NULL DEFAULT '[]'::jsonb,
  source_title text NOT NULL CHECK (char_length(source_title) BETWEEN 3 AND 300),
  source_url text CHECK (source_url IS NULL OR source_url ~ '^https://'),
  effective_from date NOT NULL,
  effective_to date,
  checksum text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
  ai_assisted boolean NOT NULL DEFAULT false,
  author_id uuid NOT NULL,
  author_name text NOT NULL DEFAULT '',
  submitted_at timestamptz,
  approved_by uuid, approved_name text, approved_at timestamptz,
  published_by uuid, published_name text, published_at timestamptz,
  retired_by uuid, retired_at timestamptz, retired_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rule_id, version),
  CHECK (effective_to IS NULL OR effective_to > effective_from),
  CHECK (approved_by IS NULL OR approved_by <> author_id),
  CHECK (published_by IS NULL OR published_by <> author_id)
);
GRANT ALL ON public.regulatory_rule_versions TO service_role;
ALTER TABLE public.regulatory_rule_versions ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS regulatory_rule_versions_rule ON public.regulatory_rule_versions (rule_id, status);

CREATE OR REPLACE FUNCTION public.regulatory_rule_versions_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'regulatory_rule_versions: no delete'; END IF;
  IF NEW.rule_id <> OLD.rule_id OR NEW.version <> OLD.version OR NEW.author_id <> OLD.author_id OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'regulatory_rule_versions: identity is immutable';
  END IF;
  IF NOT (OLD.status = 'DRAFT' AND NEW.status = 'DRAFT') AND (
    NEW.body IS DISTINCT FROM OLD.body OR NEW.cases IS DISTINCT FROM OLD.cases OR NEW.checksum <> OLD.checksum
    OR NEW.source_title <> OLD.source_title OR NEW.source_url IS DISTINCT FROM OLD.source_url
    OR NEW.effective_from <> OLD.effective_from OR NEW.effective_to IS DISTINCT FROM OLD.effective_to) THEN
    RAISE EXCEPTION 'regulatory_rule_versions: content is frozen once submitted';
  END IF;
  IF NEW.status <> OLD.status AND NOT (
    (OLD.status = 'DRAFT' AND NEW.status IN ('IN_REVIEW','RETIRED')) OR
    (OLD.status = 'IN_REVIEW' AND NEW.status IN ('APPROVED','DRAFT','RETIRED')) OR
    (OLD.status = 'APPROVED' AND NEW.status IN ('PUBLISHED','RETIRED')) OR
    (OLD.status = 'PUBLISHED' AND NEW.status = 'RETIRED')) THEN
    RAISE EXCEPTION 'regulatory_rule_versions: invalid transition % -> %', OLD.status, NEW.status;
  END IF;
  IF OLD.status = 'RETIRED' THEN RAISE EXCEPTION 'regulatory_rule_versions: retired versions are final'; END IF;
  IF OLD.published_at IS NOT NULL AND (NEW.published_at IS DISTINCT FROM OLD.published_at OR NEW.published_by IS DISTINCT FROM OLD.published_by) THEN
    RAISE EXCEPTION 'regulatory_rule_versions: publication is final';
  END IF;
  IF NEW.status = 'PUBLISHED' AND (NEW.approved_by IS NULL OR NEW.published_by IS NULL) THEN
    RAISE EXCEPTION 'regulatory_rule_versions: publication needs an approver and a publisher';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER regulatory_rule_versions_guard BEFORE UPDATE OR DELETE ON public.regulatory_rule_versions FOR EACH ROW EXECUTE FUNCTION public.regulatory_rule_versions_guard();

CREATE TABLE IF NOT EXISTS public.regulatory_rule_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid NOT NULL REFERENCES public.regulatory_rules(id),
  version_id uuid REFERENCES public.regulatory_rule_versions(id),
  action text NOT NULL CHECK (action ~ '^[A-Z_]{3,40}$'),
  actor_id uuid NOT NULL,
  actor_name text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.regulatory_rule_events TO service_role;
ALTER TABLE public.regulatory_rule_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS regulatory_rule_events_rule ON public.regulatory_rule_events (rule_id, created_at DESC);
CREATE TRIGGER regulatory_rule_events_immutable BEFORE UPDATE OR DELETE ON public.regulatory_rule_events FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE IF NOT EXISTS public.rule_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES public.records(id),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  rule_key text NOT NULL,
  rule_version_id uuid NOT NULL REFERENCES public.regulatory_rule_versions(id),
  version integer NOT NULL,
  checksum text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
  reference_date date NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (record_id, rule_key)
);
GRANT ALL ON public.rule_applications TO service_role;
ALTER TABLE public.rule_applications ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER rule_applications_immutable BEFORE UPDATE OR DELETE ON public.rule_applications FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE IF NOT EXISTS public.reviewer_designations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL DEFAULT '' CHECK (char_length(name) <= 160),
  email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 254),
  countries text[] NOT NULL CHECK (cardinality(countries) >= 1),
  rights text[] NOT NULL DEFAULT ARRAY['rules','documents'] CHECK (rights <@ ARRAY['rules','documents','publish']::text[] AND cardinality(rights) >= 1),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  designated_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid,
  CHECK (designated_by <> user_id)
);
GRANT ALL ON public.reviewer_designations TO service_role;
ALTER TABLE public.reviewer_designations ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS reviewer_designations_active ON public.reviewer_designations (user_id) WHERE revoked_at IS NULL;
CREATE OR REPLACE FUNCTION public.reviewer_designations_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'reviewer_designations: no delete'; END IF;
  IF OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL OR NEW.revoked_by IS NULL
     OR (to_jsonb(NEW) - 'revoked_at' - 'revoked_by') <> (to_jsonb(OLD) - 'revoked_at' - 'revoked_by') THEN
    RAISE EXCEPTION 'reviewer_designations: only a single revocation is allowed';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER reviewer_designations_guard BEFORE UPDATE OR DELETE ON public.reviewer_designations FOR EACH ROW EXECUTE FUNCTION public.reviewer_designations_guard();

COMMENT ON TABLE public.regulatory_rule_versions IS 'F21 versioned rules: content frozen after submission, author differs from approver and publisher, never deleted.';
COMMENT ON TABLE public.rule_applications IS 'Rule version applied to each dossier (one per rule key), append-only.';
COMMENT ON TABLE public.reviewer_designations IS 'Second reviewer designated by a global admin: limited review space only, revocable once, never deleted.';