CREATE TABLE public.ops_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_key text NOT NULL CHECK (length(item_key) BETWEEN 3 AND 120),
  item_kind text NOT NULL CHECK (item_kind IN ('dossier', 'document', 'payment', 'appointment', 'security')),
  country text CHECK (country IS NULL OR country ~ '^[A-Z]{2}$'),
  assignee uuid NOT NULL,
  backup uuid,
  due_at timestamptz NOT NULL,
  note text NOT NULL CHECK (length(note) BETWEEN 3 AND 300),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (backup IS NULL OR backup <> assignee)
);
GRANT ALL ON public.ops_assignments TO service_role;
ALTER TABLE public.ops_assignments ENABLE ROW LEVEL SECURITY;
CREATE INDEX ops_assignments_item_idx ON public.ops_assignments (item_key, created_at DESC);
CREATE INDEX ops_assignments_assignee_idx ON public.ops_assignments (assignee, created_at DESC);
CREATE OR REPLACE FUNCTION public.ops_assignments_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'ops_assignments is append-only'; END $$;
CREATE TRIGGER ops_assignments_append_only BEFORE UPDATE OR DELETE ON public.ops_assignments FOR EACH ROW EXECUTE FUNCTION public.ops_assignments_append_only();
CREATE TRIGGER ops_assignments_no_truncate BEFORE TRUNCATE ON public.ops_assignments FOR EACH STATEMENT EXECUTE FUNCTION public.ops_assignments_append_only();