ALTER TABLE public.data_deletion_requests
  ADD COLUMN due_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  ADD COLUMN identity_verified_at timestamptz,
  ADD COLUMN identity_method text,
  ADD COLUMN identity_verified_by uuid,
  ADD COLUMN closed_at timestamptz,
  ADD COLUMN closed_by uuid,
  ADD COLUMN resolution_note text,
  ADD COLUMN revision integer NOT NULL DEFAULT 0;
CREATE INDEX data_deletion_requests_open_idx ON public.data_deletion_requests (status, due_at);

CREATE TABLE public.data_deletion_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.data_deletion_requests(id),
  actor_id uuid NOT NULL,
  action text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.data_deletion_events TO service_role;
ALTER TABLE public.data_deletion_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX data_deletion_events_req_idx ON public.data_deletion_events (request_id, created_at);

CREATE OR REPLACE FUNCTION public.data_deletion_events_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'data_deletion_events is append-only'; END $$;
CREATE TRIGGER data_deletion_events_no_change BEFORE UPDATE OR DELETE ON public.data_deletion_events
  FOR EACH ROW EXECUTE FUNCTION public.data_deletion_events_immutable();