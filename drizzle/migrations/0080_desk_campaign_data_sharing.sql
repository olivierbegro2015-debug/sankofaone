CREATE TABLE public.desk_sharing_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  campaign_id uuid NOT NULL REFERENCES public.desk_units(id) ON DELETE RESTRICT,
  recipient_name text NOT NULL CHECK (char_length(recipient_name) BETWEEN 2 AND 160),
  recipient_kind text NOT NULL CHECK (recipient_kind IN ('FUNDER','PROGRAMME','PARTNER','OTHER')),
  purpose text NOT NULL CHECK (purpose IN ('FOLLOWUP','EVALUATION','SUPPORT','FUNDING')),
  level text NOT NULL CHECK (level IN ('AGGREGATE','INDIVIDUAL')),
  fields text[] NOT NULL DEFAULT '{}',
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  reference text NOT NULL CHECK (char_length(reference) BETWEEN 2 AND 120),
  note text CHECK (note IS NULL OR char_length(note) <= 1000),
  rules_version text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','APPROVED','REJECTED','WITHDRAWN','REVOKED')),
  proposed_by uuid NOT NULL,
  proposed_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid, decided_at timestamptz, decision_note text CHECK (decision_note IS NULL OR char_length(decision_note) <= 2000),
  revoked_by uuid, revoked_at timestamptz, revoke_reason text CHECK (revoke_reason IS NULL OR char_length(revoke_reason) <= 1000),
  CHECK (ends_on > starts_on AND ends_on - starts_on <= 730),
  CHECK (fields <@ ARRAY['NAME','PLACE','ACTIVITY','STEP','AID']::text[]),
  CHECK ((level = 'AGGREGATE' AND cardinality(fields) = 0) OR (level = 'INDIVIDUAL' AND cardinality(fields) > 0))
);
CREATE INDEX desk_sharing_agreements_app ON public.desk_sharing_agreements (application_id, proposed_at DESC);
CREATE INDEX desk_sharing_agreements_campaign ON public.desk_sharing_agreements (campaign_id, status);
CREATE UNIQUE INDEX desk_sharing_agreements_one_pending ON public.desk_sharing_agreements (campaign_id, lower(recipient_name)) WHERE status = 'PROPOSED';
GRANT ALL ON public.desk_sharing_agreements TO service_role;
ALTER TABLE public.desk_sharing_agreements ENABLE ROW LEVEL SECURITY;

-- Content is fixed once proposed; only the allowed status changes (with who/when/why) are possible, never a delete.
CREATE OR REPLACE FUNCTION public.desk_sharing_agreements_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'desk_sharing_agreements rows are never deleted'; END IF;
  IF (NEW.application_id, NEW.campaign_id, NEW.recipient_name, NEW.recipient_kind, NEW.purpose, NEW.level, NEW.fields, NEW.starts_on, NEW.ends_on, NEW.reference, NEW.note, NEW.rules_version, NEW.proposed_by, NEW.proposed_at)
     IS DISTINCT FROM (OLD.application_id, OLD.campaign_id, OLD.recipient_name, OLD.recipient_kind, OLD.purpose, OLD.level, OLD.fields, OLD.starts_on, OLD.ends_on, OLD.reference, OLD.note, OLD.rules_version, OLD.proposed_by, OLD.proposed_at) THEN
    RAISE EXCEPTION 'agreement content is immutable';
  END IF;
  IF NOT ((OLD.status = 'PROPOSED' AND NEW.status IN ('APPROVED','REJECTED','WITHDRAWN')) OR (OLD.status = 'APPROVED' AND NEW.status = 'REVOKED')) THEN
    RAISE EXCEPTION 'invalid agreement status change % -> %', OLD.status, NEW.status;
  END IF;
  IF NEW.status IN ('APPROVED','REJECTED') AND (NEW.decided_by IS NULL OR NEW.decided_at IS NULL OR coalesce(NEW.decision_note, '') = '') THEN RAISE EXCEPTION 'decision needs author, date and note'; END IF;
  IF NEW.status = 'REVOKED' AND (NEW.revoked_by IS NULL OR NEW.revoked_at IS NULL OR coalesce(NEW.revoke_reason, '') = '') THEN RAISE EXCEPTION 'revocation needs author, date and reason'; END IF;
  IF OLD.status = 'APPROVED' AND (NEW.decided_by, NEW.decided_at, NEW.decision_note) IS DISTINCT FROM (OLD.decided_by, OLD.decided_at, OLD.decision_note) THEN RAISE EXCEPTION 'decision is immutable'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER desk_sharing_agreements_guard BEFORE UPDATE OR DELETE ON public.desk_sharing_agreements FOR EACH ROW EXECUTE FUNCTION public.desk_sharing_agreements_guard();
REVOKE ALL ON FUNCTION public.desk_sharing_agreements_guard() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.desk_sharing_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint GENERATED ALWAYS AS IDENTITY,
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  agreement_id uuid NOT NULL REFERENCES public.desk_sharing_agreements(id) ON DELETE RESTRICT,
  census_id uuid NOT NULL REFERENCES public.desk_census(id) ON DELETE RESTRICT,
  granted boolean NOT NULL,
  consent_text text NOT NULL DEFAULT '' CHECK (char_length(consent_text) <= 2000),
  rules_version text NOT NULL DEFAULT '',
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT granted OR char_length(consent_text) > 20)
);
CREATE INDEX desk_sharing_consents_lookup ON public.desk_sharing_consents (agreement_id, census_id, seq DESC);
CREATE INDEX desk_sharing_consents_census ON public.desk_sharing_consents (census_id, seq DESC);
GRANT ALL ON public.desk_sharing_consents TO service_role;
ALTER TABLE public.desk_sharing_consents ENABLE ROW LEVEL SECURITY;

-- A "yes" is only possible for a validated, current, per-person agreement of the person's own campaign.
CREATE OR REPLACE FUNCTION public.desk_sharing_consents_check() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _a record; _c record;
BEGIN
  SELECT application_id, campaign_id, status, level, starts_on, ends_on INTO _a FROM public.desk_sharing_agreements WHERE id = NEW.agreement_id;
  SELECT application_id, campaign_id INTO _c FROM public.desk_census WHERE id = NEW.census_id;
  IF _a.application_id IS DISTINCT FROM NEW.application_id OR _c.application_id IS DISTINCT FROM NEW.application_id OR _c.campaign_id IS DISTINCT FROM _a.campaign_id THEN
    RAISE EXCEPTION 'consent outside the agreement campaign';
  END IF;
  IF _a.level <> 'INDIVIDUAL' THEN RAISE EXCEPTION 'aggregate agreements need no personal consent'; END IF;
  IF NEW.granted AND NOT (_a.status = 'APPROVED' AND current_date BETWEEN _a.starts_on AND _a.ends_on) THEN
    RAISE EXCEPTION 'agreement is not current';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER desk_sharing_consents_check BEFORE INSERT ON public.desk_sharing_consents FOR EACH ROW EXECUTE FUNCTION public.desk_sharing_consents_check();
REVOKE ALL ON FUNCTION public.desk_sharing_consents_check() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.desk_sharing_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint GENERATED ALWAYS AS IDENTITY,
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  agreement_id uuid NOT NULL REFERENCES public.desk_sharing_agreements(id) ON DELETE RESTRICT,
  level text NOT NULL CHECK (level IN ('AGGREGATE','INDIVIDUAL')),
  fields text[] NOT NULL DEFAULT '{}',
  row_count integer NOT NULL CHECK (row_count >= 0),
  actor_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX desk_sharing_exports_agreement ON public.desk_sharing_exports (agreement_id, seq DESC);
GRANT ALL ON public.desk_sharing_exports TO service_role;
ALTER TABLE public.desk_sharing_exports ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.desk_sharing_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;
CREATE TRIGGER desk_sharing_consents_append_only BEFORE UPDATE OR DELETE ON public.desk_sharing_consents FOR EACH ROW EXECUTE FUNCTION public.desk_sharing_append_only();
CREATE TRIGGER desk_sharing_exports_append_only BEFORE UPDATE OR DELETE ON public.desk_sharing_exports FOR EACH ROW EXECUTE FUNCTION public.desk_sharing_append_only();
REVOKE ALL ON FUNCTION public.desk_sharing_append_only() FROM PUBLIC, anon, authenticated;