CREATE TABLE public.desk_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('REGION','SITE','CAMPAIGN')),
  parent_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX desk_units_name ON public.desk_units (application_id, kind, lower(name));
CREATE INDEX desk_units_application ON public.desk_units (application_id, kind);
GRANT ALL ON public.desk_units TO service_role;
ALTER TABLE public.desk_units ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.desk_units_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Une unité du guichet ne peut pas être supprimée.'; END IF;
  IF NEW.application_id <> OLD.application_id OR NEW.kind <> OLD.kind OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Ces informations de l''unité sont figées.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER desk_units_guard BEFORE UPDATE OR DELETE ON public.desk_units FOR EACH ROW EXECUTE FUNCTION public.desk_units_guard();

ALTER TABLE public.desk_agents
  ADD COLUMN role text NOT NULL DEFAULT 'INTAKE_AGENT',
  ADD COLUMN unit_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT;
ALTER TABLE public.desk_agents
  ADD CONSTRAINT desk_agents_role_check CHECK (role IN ('NATIONAL_ADMIN','REGIONAL_MANAGER','SITE_MANAGER','FIELD_SUPERVISOR','INTAKE_AGENT','LEGAL_REVIEWER','FINANCE_OFFICER','AUDITOR'));

ALTER TABLE public.desk_agent_events DROP CONSTRAINT IF EXISTS desk_agent_events_action_check;
ALTER TABLE public.desk_agent_events ADD CONSTRAINT desk_agent_events_action_check CHECK (action IN ('INVITED','ACCEPTED','DECLINED','CANCELLED','REMOVED','ROLE_CHANGED'));
ALTER TABLE public.desk_agent_events ADD COLUMN details jsonb;

CREATE SEQUENCE public.desk_census_ref_seq;
GRANT USAGE ON SEQUENCE public.desk_census_ref_seq TO service_role;

CREATE TABLE public.desk_census (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  reference text NOT NULL DEFAULT '',
  country text NOT NULL CHECK (char_length(country) = 2),
  agent_user_id uuid NOT NULL,
  created_by uuid NOT NULL,
  region_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT,
  site_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT,
  campaign_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT,
  client_request_id text CHECK (client_request_id IS NULL OR char_length(client_request_id) BETWEEN 8 AND 80),
  first_name text NOT NULL DEFAULT '' CHECK (char_length(first_name) <= 60),
  last_name text NOT NULL DEFAULT '' CHECK (char_length(last_name) <= 60),
  usual_name text NOT NULL DEFAULT '' CHECK (char_length(usual_name) <= 120),
  name_key text NOT NULL DEFAULT '',
  phone text CHECK (phone IS NULL OR char_length(phone) BETWEEN 6 AND 30),
  phone_key text,
  region_label text NOT NULL DEFAULT '' CHECK (char_length(region_label) <= 120),
  city text NOT NULL DEFAULT '' CHECK (char_length(city) <= 120),
  commune text NOT NULL DEFAULT '' CHECK (char_length(commune) <= 120),
  district text NOT NULL DEFAULT '' CHECK (char_length(district) <= 120),
  commune_key text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '' CHECK (char_length(location) <= 200),
  language text NOT NULL DEFAULT '' CHECK (char_length(language) <= 40),
  channel text NOT NULL CHECK (channel IN ('DESK','FIELD','CAMPAIGN','PARTNER','SELF')),
  trade text NOT NULL DEFAULT '' CHECK (char_length(trade) <= 400),
  sector text NOT NULL DEFAULT '' CHECK (char_length(sector) <= 40),
  started_on text NOT NULL DEFAULT '' CHECK (char_length(started_on) <= 7),
  existing boolean NOT NULL DEFAULT true,
  workers integer NOT NULL DEFAULT 1 CHECK (workers BETWEEN 0 AND 100000),
  partners text NOT NULL DEFAULT 'ALONE' CHECK (partners IN ('ALONE','SEVERAL')),
  revenue_band text CHECK (revenue_band IS NULL OR char_length(revenue_band) <= 20),
  has_rccm boolean NOT NULL DEFAULT false,
  has_dfe boolean NOT NULL DEFAULT false,
  other_proof text NOT NULL DEFAULT '' CHECK (char_length(other_proof) <= 120),
  needs_license boolean NOT NULL DEFAULT false,
  priority_need text NOT NULL DEFAULT 'FORMALIZATION' CHECK (char_length(priority_need) <= 20),
  info_given_at timestamptz,
  info_version text,
  info_language text,
  legal_basis text NOT NULL CHECK (legal_basis IN ('INFORMED_MANDATE','INFORMED_ONLY','MANDATE_LEGACY')),
  mandate_at timestamptz,
  mandate_reference text CHECK (mandate_reference IS NULL OR char_length(mandate_reference) <= 60),
  proposed_situation text NOT NULL CHECK (proposed_situation IN ('PROJECT','INFORMAL','ENTREPRENANT','REGISTERED','LICENSED')),
  situation text CHECK (situation IS NULL OR situation IN ('PROJECT','INFORMAL','ENTREPRENANT','REGISTERED','LICENSED')),
  situation_note text CHECK (situation_note IS NULL OR char_length(situation_note) <= 1000),
  diagnosed_at timestamptz,
  diagnosed_by uuid,
  orientation_path text CHECK (orientation_path IS NULL OR orientation_path IN ('PREPARE','FORMALIZE','ENTREPRENANT','LINK_EXISTING','AUTHORITY')),
  orientation_form text CHECK (orientation_form IS NULL OR char_length(orientation_form) <= 20),
  orientation_validated_at timestamptz,
  orientation_validated_by uuid,
  dossier_id uuid UNIQUE REFERENCES public.desk_dossiers(id) ON DELETE RESTRICT,
  instruction_at timestamptz,
  complement_requested_at timestamptz,
  complement_note text CHECK (complement_note IS NULL OR char_length(complement_note) <= 2000),
  complement_resolved_at timestamptz,
  refusal_at timestamptz,
  refusal_note text CHECK (refusal_note IS NULL OR char_length(refusal_note) <= 2000),
  refusal_document_id uuid REFERENCES public.documents(id) ON DELETE RESTRICT,
  delivered_at timestamptz,
  delivered_by uuid,
  followup_started_at timestamptz,
  abandoned_at timestamptz,
  abandon_reason text CHECK (abandon_reason IS NULL OR char_length(abandon_reason) <= 40),
  duplicate_of uuid REFERENCES public.desk_census(id) ON DELETE RESTRICT,
  duplicate_suspects integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'RECENSE',
  status_at timestamptz NOT NULL DEFAULT now(),
  milestones jsonb NOT NULL DEFAULT '{}'::jsonb,
  needs_sync boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT desk_census_named CHECK (usual_name <> '' OR (first_name <> '' AND last_name <> ''))
);
CREATE UNIQUE INDEX desk_census_reference ON public.desk_census (reference);
CREATE UNIQUE INDEX desk_census_request ON public.desk_census (application_id, client_request_id) WHERE client_request_id IS NOT NULL;
CREATE INDEX desk_census_app_created ON public.desk_census (application_id, created_at DESC);
CREATE INDEX desk_census_app_status ON public.desk_census (application_id, status);
CREATE INDEX desk_census_app_region ON public.desk_census (application_id, region_id);
CREATE INDEX desk_census_app_site ON public.desk_census (application_id, site_id);
CREATE INDEX desk_census_app_agent ON public.desk_census (application_id, agent_user_id);
CREATE INDEX desk_census_app_phone ON public.desk_census (application_id, phone_key);
CREATE INDEX desk_census_app_commune ON public.desk_census (application_id, commune_key);
CREATE INDEX desk_census_sync ON public.desk_census (application_id) WHERE needs_sync;
GRANT ALL ON public.desk_census TO service_role;
ALTER TABLE public.desk_census ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.desk_census_reference() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.reference IS NULL OR NEW.reference = '' THEN
    NEW.reference := 'REC-' || upper(NEW.country) || '-' || to_char(now(), 'YY') || lpad(nextval('public.desk_census_ref_seq')::text, 6, '0');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER desk_census_reference BEFORE INSERT ON public.desk_census FOR EACH ROW EXECUTE FUNCTION public.desk_census_reference();

CREATE OR REPLACE FUNCTION public.desk_census_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Un recensement ne peut pas être supprimé.'; END IF;
  IF NEW.application_id <> OLD.application_id OR NEW.reference <> OLD.reference OR NEW.country <> OLD.country OR NEW.created_by <> OLD.created_by
     OR NEW.created_at <> OLD.created_at OR NEW.legal_basis <> OLD.legal_basis OR NEW.proposed_situation <> OLD.proposed_situation THEN
    RAISE EXCEPTION 'Ces informations du recensement sont figées.';
  END IF;
  IF OLD.info_given_at IS NOT NULL AND NEW.info_given_at IS DISTINCT FROM OLD.info_given_at THEN RAISE EXCEPTION 'La preuve d''information est figée.'; END IF;
  IF OLD.mandate_at IS NOT NULL AND (NEW.mandate_at IS DISTINCT FROM OLD.mandate_at OR NEW.mandate_reference IS DISTINCT FROM OLD.mandate_reference) THEN RAISE EXCEPTION 'Le mandat enregistré est figé.'; END IF;
  IF OLD.dossier_id IS NOT NULL AND NEW.dossier_id IS DISTINCT FROM OLD.dossier_id THEN RAISE EXCEPTION 'Le dossier ouvert est figé.'; END IF;
  IF OLD.refusal_at IS NOT NULL AND (NEW.refusal_at IS DISTINCT FROM OLD.refusal_at OR NEW.refusal_note IS DISTINCT FROM OLD.refusal_note) THEN RAISE EXCEPTION 'Le refus enregistré est figé.'; END IF;
  IF OLD.delivered_at IS NOT NULL AND NEW.delivered_at IS DISTINCT FROM OLD.delivered_at THEN RAISE EXCEPTION 'La remise enregistrée est figée.'; END IF;
  IF OLD.followup_started_at IS NOT NULL AND NEW.followup_started_at IS DISTINCT FROM OLD.followup_started_at THEN RAISE EXCEPTION 'Le début de l''accompagnement est figé.'; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER desk_census_guard BEFORE UPDATE OR DELETE ON public.desk_census FOR EACH ROW EXECUTE FUNCTION public.desk_census_guard();

CREATE TABLE public.desk_dossier_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  census_id uuid NOT NULL REFERENCES public.desk_census(id) ON DELETE RESTRICT,
  actor_id uuid,
  action text NOT NULL CHECK (char_length(action) BETWEEN 2 AND 60),
  from_status text,
  to_status text,
  note text CHECK (note IS NULL OR char_length(note) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX desk_dossier_events_census ON public.desk_dossier_events (census_id, created_at);
CREATE INDEX desk_dossier_events_app ON public.desk_dossier_events (application_id, created_at DESC);
GRANT ALL ON public.desk_dossier_events TO service_role;
ALTER TABLE public.desk_dossier_events ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.desk_dossier_events_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'desk_dossier_events is append-only';
END $$;
CREATE TRIGGER desk_dossier_events_append_only BEFORE UPDATE OR DELETE ON public.desk_dossier_events FOR EACH ROW EXECUTE FUNCTION public.desk_dossier_events_append_only();
REVOKE ALL ON FUNCTION public.desk_dossier_events_append_only() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.desk_tariffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version > 0),
  mode text NOT NULL CHECK (mode IN ('ENTREPRENEUR','AGENCY','MIXED','FREE')),
  lines jsonb NOT NULL,
  note text CHECK (note IS NULL OR char_length(note) <= 2000),
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','APPROVED','REJECTED','WITHDRAWN','SUPERSEDED')),
  proposed_by uuid NOT NULL,
  proposed_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid,
  decided_at timestamptz,
  decision_note text CHECK (decision_note IS NULL OR char_length(decision_note) <= 2000),
  UNIQUE (application_id, version)
);
CREATE UNIQUE INDEX desk_tariffs_one_approved ON public.desk_tariffs (application_id) WHERE status = 'APPROVED';
CREATE UNIQUE INDEX desk_tariffs_one_proposed ON public.desk_tariffs (application_id) WHERE status = 'PROPOSED';
GRANT ALL ON public.desk_tariffs TO service_role;
ALTER TABLE public.desk_tariffs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.desk_tariffs_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Une grille de frais ne peut pas être supprimée.'; END IF;
  IF NEW.application_id <> OLD.application_id OR NEW.version <> OLD.version OR NEW.mode <> OLD.mode OR NEW.lines <> OLD.lines
     OR NEW.note IS DISTINCT FROM OLD.note OR NEW.proposed_by <> OLD.proposed_by OR NEW.proposed_at <> OLD.proposed_at THEN
    RAISE EXCEPTION 'Une grille de frais proposée ne peut plus être modifiée.';
  END IF;
  IF NEW.status <> OLD.status AND NOT (
    (OLD.status = 'PROPOSED' AND NEW.status IN ('APPROVED','REJECTED','WITHDRAWN')) OR (OLD.status = 'APPROVED' AND NEW.status = 'SUPERSEDED')
  ) THEN
    RAISE EXCEPTION 'Changement de statut de la grille non autorisé.';
  END IF;
  IF OLD.decided_at IS NOT NULL AND (NEW.decided_at IS DISTINCT FROM OLD.decided_at OR NEW.decided_by IS DISTINCT FROM OLD.decided_by OR NEW.decision_note IS DISTINCT FROM OLD.decision_note) THEN
    RAISE EXCEPTION 'La décision sur la grille est figée.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER desk_tariffs_guard BEFORE UPDATE OR DELETE ON public.desk_tariffs FOR EACH ROW EXECUTE FUNCTION public.desk_tariffs_guard();

CREATE OR REPLACE FUNCTION public.approve_desk_tariff(_id uuid, _admin uuid, _note text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _app uuid;
BEGIN
  SELECT application_id INTO _app FROM public.desk_tariffs WHERE id = _id AND status = 'PROPOSED' FOR UPDATE;
  IF _app IS NULL THEN RETURN false; END IF;
  UPDATE public.desk_tariffs SET status = 'SUPERSEDED' WHERE application_id = _app AND status = 'APPROVED';
  UPDATE public.desk_tariffs SET status = 'APPROVED', decided_by = _admin, decided_at = now(), decision_note = _note WHERE id = _id AND status = 'PROPOSED';
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.approve_desk_tariff(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_desk_tariff(uuid, uuid, text) TO service_role;

CREATE TABLE public.desk_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  census_id uuid NOT NULL REFERENCES public.desk_census(id) ON DELETE RESTRICT,
  fee_type text NOT NULL CHECK (fee_type IN ('SERVICE','DOCUMENTS','OFFICIAL')),
  payer text NOT NULL CHECK (payer IN ('ENTREPRENEUR','AGENCY')),
  amount integer NOT NULL CHECK (amount >= 0),
  status text NOT NULL CHECK (status IN ('DUE','PAID','WAIVED')),
  tariff_id uuid REFERENCES public.desk_tariffs(id) ON DELETE RESTRICT,
  tariff_version integer,
  receipt_reference text CHECK (receipt_reference IS NULL OR char_length(receipt_reference) BETWEEN 2 AND 60),
  settlement_reference text CHECK (settlement_reference IS NULL OR char_length(settlement_reference) BETWEEN 2 AND 80),
  paid_at timestamptz,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (census_id, fee_type, payer),
  CONSTRAINT desk_charges_paid_has_proof CHECK (status <> 'PAID' OR (paid_at IS NOT NULL AND (receipt_reference IS NOT NULL OR settlement_reference IS NOT NULL)))
);
CREATE INDEX desk_charges_app ON public.desk_charges (application_id, payer, status);
GRANT ALL ON public.desk_charges TO service_role;
ALTER TABLE public.desk_charges ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.desk_charges_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Un frais ne peut pas être supprimé.'; END IF;
  IF NEW.application_id <> OLD.application_id OR NEW.census_id <> OLD.census_id OR NEW.fee_type <> OLD.fee_type OR NEW.payer <> OLD.payer
     OR NEW.amount <> OLD.amount OR NEW.tariff_id IS DISTINCT FROM OLD.tariff_id OR NEW.tariff_version IS DISTINCT FROM OLD.tariff_version THEN
    RAISE EXCEPTION 'Le montant et le payeur d''un frais sont figés.';
  END IF;
  IF OLD.status <> 'DUE' THEN RAISE EXCEPTION 'Ce frais est déjà réglé ou exonéré.'; END IF;
  IF NEW.status NOT IN ('DUE','PAID') THEN RAISE EXCEPTION 'Changement de statut du frais non autorisé.'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER desk_charges_guard BEFORE UPDATE OR DELETE ON public.desk_charges FOR EACH ROW EXECUTE FUNCTION public.desk_charges_guard();

CREATE OR REPLACE FUNCTION public.desk_census_mark_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.kind = 'formalizations' THEN
    UPDATE public.desk_census c SET needs_sync = true
      FROM public.desk_dossiers d
     WHERE d.business_id = NEW.business_id AND c.dossier_id = d.id AND NOT c.needs_sync;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.desk_census_mark_sync() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER desk_census_mark_sync AFTER INSERT OR UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION public.desk_census_mark_sync();

CREATE OR REPLACE FUNCTION public.desk_census_status_counts(_app uuid, _region uuid, _site uuid, _agent uuid) RETURNS TABLE(status text, n bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.status, count(*) FROM public.desk_census c
   WHERE c.application_id = _app AND (_region IS NULL OR c.region_id = _region) AND (_site IS NULL OR c.site_id = _site)
     AND (_agent IS NULL OR c.agent_user_id = _agent) AND c.duplicate_of IS NULL
   GROUP BY c.status
$$;
REVOKE ALL ON FUNCTION public.desk_census_status_counts(uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.desk_census_status_counts(uuid, uuid, uuid, uuid) TO service_role;

-- Backfill: every desk dossier already opened gets its census row (same agent, mandate and dates), then its paid desk payment.
INSERT INTO public.desk_census (application_id, country, agent_user_id, created_by, first_name, last_name, phone, phone_key, city, commune, channel, trade,
  existing, legal_basis, mandate_at, proposed_situation, situation, diagnosed_at, orientation_path, orientation_form, orientation_validated_at, dossier_id,
  status, status_at, needs_sync, created_at)
SELECT d.application_id, upper(b.country), d.agent_user_id, d.agent_user_id, d.first_name, d.last_name, d.phone,
  CASE WHEN length(regexp_replace(coalesce(d.phone, ''), '\D', '', 'g')) >= 8 THEN right(regexp_replace(d.phone, '\D', '', 'g'), 8) END,
  left(coalesce(b.city, ''), 120), left(coalesce(b.city, ''), 120), 'DESK', left(coalesce(b.activity, ''), 400),
  true, 'MANDATE_LEGACY', d.paper_mandate_confirmed_at, 'INFORMAL', 'INFORMAL', d.created_at, 'FORMALIZE', b.legal_form, d.created_at, d.id,
  'DOSSIER_OUVERT', d.created_at, true, d.created_at
FROM public.desk_dossiers d JOIN public.businesses b ON b.id = d.business_id;

INSERT INTO public.desk_dossier_events (application_id, census_id, actor_id, action, to_status, note, created_at)
SELECT c.application_id, c.id, NULL, 'BACKFILLED', 'DOSSIER_OUVERT', 'Dossier du guichet repris dans le suivi V6.1.', c.created_at FROM public.desk_census c;

INSERT INTO public.desk_charges (application_id, census_id, fee_type, payer, amount, status, receipt_reference, paid_at, recorded_by, created_at)
SELECT c.application_id, c.id, 'SERVICE', 'ENTREPRENEUR', d.paid_amount, 'PAID', d.receipt_reference, d.paid_at, d.payment_recorded_by, d.paid_at
FROM public.desk_census c JOIN public.desk_dossiers d ON d.id = c.dossier_id WHERE d.paid_at IS NOT NULL;