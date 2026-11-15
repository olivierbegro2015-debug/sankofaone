CREATE TABLE public.state_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  administration_id uuid NOT NULL REFERENCES public.partner_applications(id),
  user_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 160),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  role text NOT NULL CHECK (role IN ('AGENT','VALIDATOR')),
  active boolean NOT NULL DEFAULT true,
  added_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deactivated_at timestamptz
);
COMMENT ON TABLE public.state_agents IS 'Agents of a public administration partner (state digital desk). Written only by the engine.';
CREATE UNIQUE INDEX state_agents_one_active_idx ON public.state_agents (user_id) WHERE active;
CREATE INDEX state_agents_admin_idx ON public.state_agents (administration_id);
GRANT SELECT ON public.state_agents TO authenticated;
GRANT ALL ON public.state_agents TO service_role;
ALTER TABLE public.state_agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agents read own row" ON public.state_agents FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.state_filings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  administration_id uuid NOT NULL REFERENCES public.partner_applications(id),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  record_id uuid NOT NULL REFERENCES public.records(id),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  status text NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED','IN_PROGRESS','NEEDS_INFO','PROPOSED','VALIDATED','REJECTED')),
  document_ids uuid[] NOT NULL DEFAULT '{}',
  transmitted_by uuid NOT NULL,
  transmitted_name text NOT NULL DEFAULT '',
  transmitted_at timestamptz NOT NULL DEFAULT now(),
  assigned_to uuid,
  assigned_name text,
  proposed_by uuid,
  proposed_name text,
  proposal_note text CHECK (proposal_note IS NULL OR char_length(proposal_note) <= 2000),
  info_request text CHECK (info_request IS NULL OR char_length(info_request) <= 2000),
  decision_note text CHECK (decision_note IS NULL OR char_length(decision_note) <= 2000),
  decided_by uuid,
  decided_name text,
  decided_at timestamptz,
  official_reference text CHECK (official_reference IS NULL OR char_length(official_reference) BETWEEN 2 AND 80),
  official_date date,
  official_document_id uuid REFERENCES public.documents(id),
  revision integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT state_filings_validated_has_proof CHECK (status <> 'VALIDATED' OR (official_reference IS NOT NULL AND official_date IS NOT NULL AND official_document_id IS NOT NULL AND decided_by IS NOT NULL)),
  CONSTRAINT state_filings_four_eyes CHECK (status NOT IN ('VALIDATED','REJECTED') OR proposed_by IS NULL OR decided_by IS DISTINCT FROM proposed_by)
);
COMMENT ON TABLE public.state_filings IS 'Formalization dossiers transmitted to a public administration desk. Only the administration validates and issues official documents.';
CREATE UNIQUE INDEX state_filings_one_open_idx ON public.state_filings (record_id) WHERE status NOT IN ('VALIDATED','REJECTED');
CREATE INDEX state_filings_admin_idx ON public.state_filings (administration_id, status);
CREATE INDEX state_filings_business_idx ON public.state_filings (business_id);

CREATE OR REPLACE FUNCTION public.state_filings_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'state filings cannot be deleted'; END IF;
  IF OLD.status IN ('VALIDATED','REJECTED') THEN RAISE EXCEPTION 'decided state filings are immutable'; END IF;
  IF NEW.administration_id IS DISTINCT FROM OLD.administration_id OR NEW.business_id IS DISTINCT FROM OLD.business_id
     OR NEW.record_id IS DISTINCT FROM OLD.record_id OR NEW.country IS DISTINCT FROM OLD.country
     OR NEW.transmitted_by IS DISTINCT FROM OLD.transmitted_by OR NEW.transmitted_at IS DISTINCT FROM OLD.transmitted_at THEN
    RAISE EXCEPTION 'state filing origin is immutable';
  END IF;
  NEW.revision := OLD.revision + 1;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER state_filings_guard BEFORE UPDATE OR DELETE ON public.state_filings FOR EACH ROW EXECUTE FUNCTION public.state_filings_guard();
GRANT SELECT ON public.state_filings TO authenticated;
GRANT ALL ON public.state_filings TO service_role;
ALTER TABLE public.state_filings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read state filings" ON public.state_filings FOR SELECT TO authenticated USING (public.is_member(business_id));

CREATE TABLE public.state_filing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  filing_id uuid NOT NULL REFERENCES public.state_filings(id),
  actor_id uuid NOT NULL,
  actor_name text NOT NULL DEFAULT '',
  actor_role text NOT NULL CHECK (actor_role IN ('AGENT','VALIDATOR','STAFF')),
  action text NOT NULL CHECK (char_length(action) BETWEEN 2 AND 40),
  from_status text,
  to_status text,
  note text CHECK (note IS NULL OR char_length(note) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.state_filing_events IS 'Append-only journal of every action on a state desk filing.';
CREATE INDEX state_filing_events_filing_idx ON public.state_filing_events (filing_id, created_at);
CREATE TRIGGER state_filing_events_immutable BEFORE DELETE OR UPDATE ON public.state_filing_events FOR EACH ROW EXECUTE FUNCTION public.block_change();
GRANT ALL ON public.state_filing_events TO service_role;
ALTER TABLE public.state_filing_events ENABLE ROW LEVEL SECURITY;