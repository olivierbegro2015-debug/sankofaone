CREATE TABLE public.formalization_procedure_events (
  seq bigint GENERATED ALWAYS AS IDENTITY,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  record_id uuid NOT NULL REFERENCES public.records(id),
  step text NOT NULL CHECK (step IN ('DGI','IDU','CNPS')),
  status text NOT NULL CHECK (status IN ('IN_PROGRESS','PROOF_RECEIVED','VERIFIED','NOT_APPLICABLE')),
  note text NOT NULL CHECK (char_length(btrim(note)) BETWEEN 3 AND 2000),
  source text NOT NULL DEFAULT '' CHECK (char_length(source) <= 1000),
  document_id uuid REFERENCES public.documents(id),
  reference text NOT NULL DEFAULT '' CHECK (char_length(reference) <= 160),
  issue_date date,
  checksum text,
  authenticity_confirmed boolean NOT NULL DEFAULT false,
  actor_id uuid NOT NULL,
  actor_name text NOT NULL CHECK (char_length(actor_name) BETWEEN 1 AND 200),
  previous_event_id uuid REFERENCES public.formalization_procedure_events(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status NOT IN ('PROOF_RECEIVED','VERIFIED') OR (document_id IS NOT NULL AND checksum ~ '^[0-9a-f]{64}$')),
  CHECK (status <> 'VERIFIED' OR (authenticity_confirmed AND char_length(btrim(reference)) > 0 AND issue_date IS NOT NULL)),
  CHECK (status NOT IN ('VERIFIED','NOT_APPLICABLE') OR source ~ '^https://[^/[:space:]]+'),
  CHECK (status <> 'NOT_APPLICABLE' OR char_length(btrim(note)) >= 10)
);
GRANT SELECT ON public.formalization_procedure_events TO authenticated;
GRANT SELECT, INSERT ON public.formalization_procedure_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.formalization_procedure_events_seq_seq TO service_role;
REVOKE ALL ON public.formalization_procedure_events FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.formalization_procedure_events FROM authenticated;
ALTER TABLE public.formalization_procedure_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read post-creation tracking" ON public.formalization_procedure_events FOR SELECT TO authenticated USING (public.is_member(business_id) AND public.second_step_ok());
CREATE INDEX formalization_procedure_events_record ON public.formalization_procedure_events (record_id, seq);
CREATE UNIQUE INDEX formalization_procedure_events_no_fork ON public.formalization_procedure_events (record_id, step, COALESCE(previous_event_id,'00000000-0000-0000-0000-000000000000'::uuid));
COMMENT ON TABLE public.formalization_procedure_events IS 'Append-only CI post-registration tracking. Never updates the registration proof, tax profile, subscriptions or payments. No automatic national-law applicability inference.';
CREATE OR REPLACE FUNCTION public.guard_formalization_procedure_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE prior public.formalization_procedure_events; original public.documents;
BEGIN
  PERFORM 1 FROM public.businesses WHERE id = NEW.business_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.records r JOIN public.businesses b ON b.id = r.business_id WHERE r.id = NEW.record_id AND r.business_id = NEW.business_id AND r.kind = 'formalizations' AND r.status = 'OFFICIAL_PROOF_RECORDED' AND b.country = 'CI' AND COALESCE(r.data->>'origin','') <> 'ENTREPRENANT_DECLARATION') THEN
    RAISE EXCEPTION 'post_creation: verified CI company required';
  END IF;
  SELECT * INTO prior FROM public.formalization_procedure_events WHERE record_id = NEW.record_id AND step = NEW.step ORDER BY seq DESC LIMIT 1;
  IF NEW.previous_event_id IS DISTINCT FROM prior.id THEN RAISE EXCEPTION 'post_creation: stale event'; END IF;
  IF prior.status IN ('VERIFIED','NOT_APPLICABLE') THEN RAISE EXCEPTION 'post_creation: decided step is closed'; END IF;
  IF NEW.issue_date > current_date THEN RAISE EXCEPTION 'post_creation: future evidence date'; END IF;
  IF NEW.document_id IS NOT NULL THEN
    SELECT * INTO original FROM public.documents WHERE id = NEW.document_id AND business_id = NEW.business_id;
    IF original.id IS NULL OR original.category = 'Formalisation' OR original.checksum IS DISTINCT FROM NEW.checksum THEN RAISE EXCEPTION 'post_creation: external evidence in same business required'; END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.guard_formalization_procedure_event() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER formalization_procedure_event_guard BEFORE INSERT ON public.formalization_procedure_events FOR EACH ROW EXECUTE FUNCTION public.guard_formalization_procedure_event();
CREATE TRIGGER formalization_procedure_events_immutable BEFORE UPDATE OR DELETE ON public.formalization_procedure_events FOR EACH ROW EXECUTE FUNCTION public.block_change();
CREATE OR REPLACE FUNCTION public.trace_formalization_procedure_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.document_id IS NOT NULL THEN
    INSERT INTO public.record_documents(business_id,record_id,document_id,role,link_source,field)
    VALUES (NEW.business_id,NEW.record_id,NEW.document_id,'CLIENT_PIECE','MANUAL','postCreation:' || NEW.step || ':' || NEW.id::text)
    ON CONFLICT (record_id,document_id,field) DO NOTHING;
  END IF;
  INSERT INTO public.audit(business_id,actor,action,target_id,previous_hash,hash)
  VALUES (NEW.business_id,NEW.actor_name,'FORMALIZATION_PROCEDURE_' || NEW.step || '_' || NEW.status,NEW.id::text,'GENESIS','PENDING');
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.trace_formalization_procedure_event() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER formalization_procedure_event_trace AFTER INSERT ON public.formalization_procedure_events FOR EACH ROW EXECUTE FUNCTION public.trace_formalization_procedure_event();