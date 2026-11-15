CREATE TABLE public.desk_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id),
  user_id uuid NOT NULL,
  name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  added_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deactivated_at timestamptz
);
CREATE UNIQUE INDEX desk_agents_one_active ON public.desk_agents (user_id) WHERE active;
CREATE INDEX desk_agents_application ON public.desk_agents (application_id, created_at DESC);
GRANT ALL ON public.desk_agents TO service_role;
ALTER TABLE public.desk_agents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.desk_dossiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.partner_applications(id),
  agent_user_id uuid NOT NULL,
  business_id uuid NOT NULL UNIQUE REFERENCES public.businesses(id),
  first_name text NOT NULL CHECK (char_length(first_name) BETWEEN 1 AND 60),
  last_name text NOT NULL CHECK (char_length(last_name) BETWEEN 1 AND 60),
  phone text CHECK (phone IS NULL OR char_length(phone) BETWEEN 6 AND 30),
  paper_mandate_confirmed_at timestamptz NOT NULL,
  paid_amount integer CHECK (paid_amount IS NULL OR paid_amount > 0),
  paid_at timestamptz,
  receipt_reference text CHECK (receipt_reference IS NULL OR char_length(receipt_reference) BETWEEN 2 AND 60),
  payment_recorded_by uuid,
  signed_scan_document_id uuid REFERENCES public.documents(id),
  signed_scan_recorded_at timestamptz,
  signed_scan_recorded_by uuid,
  handover_token_hash text UNIQUE,
  handover_expires_at timestamptz,
  handover_attempts integer NOT NULL DEFAULT 0,
  claimed_by uuid,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT desk_dossiers_payment_complete CHECK ((paid_at IS NULL) = (receipt_reference IS NULL) AND (paid_at IS NULL) = (paid_amount IS NULL))
);
CREATE INDEX desk_dossiers_application ON public.desk_dossiers (application_id, created_at DESC);
CREATE INDEX desk_dossiers_agent ON public.desk_dossiers (agent_user_id, created_at DESC);
GRANT ALL ON public.desk_dossiers TO service_role;
ALTER TABLE public.desk_dossiers ENABLE ROW LEVEL SECURITY;

-- Once recorded, the desk payment, the paper mandate and the signed scan cannot be changed or removed.
CREATE OR REPLACE FUNCTION public.desk_dossiers_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Un dossier du guichet ne peut pas être supprimé.'; END IF;
  IF NEW.business_id <> OLD.business_id OR NEW.application_id <> OLD.application_id OR NEW.paper_mandate_confirmed_at <> OLD.paper_mandate_confirmed_at THEN
    RAISE EXCEPTION 'Ces informations du dossier du guichet sont figées.';
  END IF;
  IF OLD.paid_at IS NOT NULL AND (NEW.paid_at IS DISTINCT FROM OLD.paid_at OR NEW.paid_amount IS DISTINCT FROM OLD.paid_amount OR NEW.receipt_reference IS DISTINCT FROM OLD.receipt_reference) THEN
    RAISE EXCEPTION 'Le paiement enregistré au guichet ne peut plus être modifié.';
  END IF;
  IF OLD.signed_scan_document_id IS NOT NULL AND NEW.signed_scan_document_id IS DISTINCT FROM OLD.signed_scan_document_id THEN
    RAISE EXCEPTION 'Le scan signé enregistré ne peut plus être remplacé.';
  END IF;
  IF OLD.claimed_at IS NOT NULL AND (NEW.claimed_at IS DISTINCT FROM OLD.claimed_at OR NEW.claimed_by IS DISTINCT FROM OLD.claimed_by) THEN
    RAISE EXCEPTION 'Cette entreprise a déjà été remise à son entrepreneur.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER desk_dossiers_guard BEFORE UPDATE OR DELETE ON public.desk_dossiers FOR EACH ROW EXECUTE FUNCTION public.desk_dossiers_guard();

-- Who is a desk account: head of an approved formalization agency, or one of its active agents.
CREATE OR REPLACE FUNCTION public.agency_desk_role(_user uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.partner_applications WHERE user_id = _user AND status = 'APPROVED' AND profession IN ('gude_pme', 'agence_pme')) THEN 'HEAD'
    WHEN EXISTS (SELECT 1 FROM public.desk_agents WHERE user_id = _user AND active) THEN 'AGENT'
  END
$$;
REVOKE ALL ON FUNCTION public.agency_desk_role(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_desk_role(uuid) TO service_role;