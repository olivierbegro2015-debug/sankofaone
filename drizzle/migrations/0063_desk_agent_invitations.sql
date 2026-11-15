ALTER TABLE public.desk_agents
  ADD COLUMN status text NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN invited_at timestamptz,
  ADD COLUMN invite_expires_at timestamptz,
  ADD COLUMN accepted_at timestamptz,
  ADD COLUMN removed_reason text,
  ADD COLUMN removed_by uuid,
  ADD COLUMN reassigned_to uuid;

UPDATE public.desk_agents SET status = CASE WHEN active THEN 'ACTIVE' ELSE 'REMOVED' END;

ALTER TABLE public.desk_agents
  ADD CONSTRAINT desk_agents_status_check CHECK (status IN ('INVITED','ACTIVE','REMOVED','DECLINED','CANCELLED')),
  ADD CONSTRAINT desk_agents_active_matches_status CHECK (active = (status = 'ACTIVE')),
  ADD CONSTRAINT desk_agents_invite_has_expiry CHECK (status <> 'INVITED' OR invite_expires_at IS NOT NULL);

CREATE UNIQUE INDEX desk_agents_one_pending ON public.desk_agents (user_id, application_id) WHERE status = 'INVITED';

CREATE TABLE public.desk_agent_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  agent_id uuid NOT NULL REFERENCES public.desk_agents(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('INVITED','ACCEPTED','DECLINED','CANCELLED','REMOVED')),
  reason text,
  reassigned integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX desk_agent_events_application ON public.desk_agent_events (application_id, created_at DESC);
GRANT ALL ON public.desk_agent_events TO service_role;
ALTER TABLE public.desk_agent_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.desk_agent_events_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'desk_agent_events is append-only';
END $$;
CREATE TRIGGER desk_agent_events_append_only BEFORE UPDATE OR DELETE ON public.desk_agent_events FOR EACH ROW EXECUTE FUNCTION public.desk_agent_events_append_only();
REVOKE ALL ON FUNCTION public.desk_agent_events_append_only() FROM PUBLIC, anon, authenticated;