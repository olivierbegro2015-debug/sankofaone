CREATE TABLE public.admin_scope_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL CHECK (action IN ('GRANTED', 'PENDING', 'REVOKED', 'PENDING_CANCELLED')),
  email text NOT NULL,
  user_id uuid,
  scope text NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_scope_events TO service_role;
ALTER TABLE public.admin_scope_events ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.admin_scope_events_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'admin_scope_events is append-only'; END $$;
CREATE TRIGGER admin_scope_events_no_change BEFORE UPDATE OR DELETE ON public.admin_scope_events FOR EACH ROW EXECUTE FUNCTION public.admin_scope_events_append_only();
CREATE INDEX admin_scope_events_created_idx ON public.admin_scope_events (created_at DESC);