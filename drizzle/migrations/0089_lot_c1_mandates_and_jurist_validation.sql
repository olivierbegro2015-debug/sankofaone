ALTER TABLE public.reviewer_designations DROP CONSTRAINT IF EXISTS reviewer_designations_rights_check;
ALTER TABLE public.reviewer_designations ADD CONSTRAINT reviewer_designations_rights_check
  CHECK (rights <@ ARRAY['rules','documents','publish','acts']::text[] AND cardinality(rights) >= 1);

ALTER TABLE public.corporate_change_requests
  ADD COLUMN IF NOT EXISTS requester_role text NOT NULL DEFAULT 'OWNER' CHECK (requester_role IN ('OWNER','MANDATARY')),
  ADD COLUMN IF NOT EXISTS mandate_document_id uuid REFERENCES public.documents(id),
  ADD COLUMN IF NOT EXISTS mandator_name text CHECK (mandator_name IS NULL OR char_length(mandator_name) <= 160),
  ADD COLUMN IF NOT EXISTS mandate_checked_by uuid,
  ADD COLUMN IF NOT EXISTS mandate_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS template_fingerprint text;
ALTER TABLE public.corporate_change_requests ADD CONSTRAINT corporate_change_requests_mandate_check
  CHECK (requester_role = 'OWNER' OR (mandate_document_id IS NOT NULL AND coalesce(mandator_name, '') <> '')) NOT VALID;

CREATE TABLE IF NOT EXISTS public.act_template_validations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  change_type text NOT NULL CHECK (change_type IN ('SIEGE','GERANT','CAPITAL','CESSION','NOM','ACTIVITE','REDUCTION','DISSOLUTION')),
  basis text NOT NULL CHECK (char_length(basis) BETWEEN 1 AND 120),
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  decision text NOT NULL CHECK (decision IN ('APPROVED','CHANGES_REQUESTED')),
  comment text NOT NULL CHECK (char_length(comment) BETWEEN 3 AND 2000),
  reviewer_id uuid NOT NULL,
  reviewer_name text NOT NULL DEFAULT '' CHECK (char_length(reviewer_name) <= 160),
  designation_id uuid NOT NULL REFERENCES public.reviewer_designations(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS act_template_validations_lookup ON public.act_template_validations (country, change_type, fingerprint, created_at DESC);
GRANT ALL ON public.act_template_validations TO service_role;
ALTER TABLE public.act_template_validations ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.act_template_validations IS 'Local jurist (designated reviewer with the acts right) validations of act templates per country and change type, tied to a template fingerprint; append-only.';

CREATE OR REPLACE FUNCTION public.act_template_validations_check() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'act template validations are append-only'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.reviewer_designations d WHERE d.id = NEW.designation_id AND d.user_id = NEW.reviewer_id
                 AND d.revoked_at IS NULL AND 'acts' = ANY(d.rights) AND NEW.country = ANY(d.countries)) THEN
    RAISE EXCEPTION 'only a designated local jurist for this country can validate act templates';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER act_template_validations_check BEFORE INSERT OR UPDATE OR DELETE ON public.act_template_validations
  FOR EACH ROW EXECUTE FUNCTION public.act_template_validations_check();

CREATE OR REPLACE FUNCTION public.corporate_change_requests_guard() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE allowed boolean; prev_status text;
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'change requests are never deleted'; END IF;
  IF NEW.business_id <> OLD.business_id OR NEW.change_type <> OLD.change_type OR NEW.client_request_id <> OLD.client_request_id
     OR NEW.country <> OLD.country OR NEW.legal_form <> OLD.legal_form OR NEW.answers <> OLD.answers OR NEW.sankofa_fee <> OLD.sankofa_fee
     OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at
     OR NEW.requester_role IS DISTINCT FROM OLD.requester_role OR NEW.mandate_document_id IS DISTINCT FROM OLD.mandate_document_id OR NEW.mandator_name IS DISTINCT FROM OLD.mandator_name THEN
    RAISE EXCEPTION 'request content is fixed';
  END IF;
  IF OLD.status IN ('APPLIED','CANCELLED','REJECTED') THEN RAISE EXCEPTION 'request is closed'; END IF;
  IF OLD.registry_fee IS NOT NULL AND (NEW.registry_fee IS DISTINCT FROM OLD.registry_fee OR NEW.registry_fee_reference IS DISTINCT FROM OLD.registry_fee_reference OR NEW.registry_fee_document_id IS DISTINCT FROM OLD.registry_fee_document_id) THEN
    RAISE EXCEPTION 'registry fee is fixed';
  END IF;
  IF OLD.rule_version_id IS NOT NULL AND (NEW.rule_version_id IS DISTINCT FROM OLD.rule_version_id OR NEW.rule_checksum IS DISTINCT FROM OLD.rule_checksum OR NEW.rule_reference_date IS DISTINCT FROM OLD.rule_reference_date) THEN
    RAISE EXCEPTION 'applied rule is fixed';
  END IF;
  IF OLD.mandate_checked_at IS NOT NULL AND (NEW.mandate_checked_at IS DISTINCT FROM OLD.mandate_checked_at OR NEW.mandate_checked_by IS DISTINCT FROM OLD.mandate_checked_by) THEN
    RAISE EXCEPTION 'mandate check is fixed';
  END IF;
  IF NEW.mandate_checked_at IS NOT NULL AND OLD.mandate_checked_at IS NULL AND (NEW.mandate_checked_by IS NULL OR NEW.mandate_checked_by = NEW.created_by) THEN
    RAISE EXCEPTION 'the requester cannot check their own mandate';
  END IF;
  IF OLD.decision_document_id IS NOT NULL AND NEW.decision_document_id IS DISTINCT FROM OLD.decision_document_id THEN RAISE EXCEPTION 'decision is fixed'; END IF;
  IF OLD.filing_reference IS NOT NULL AND NEW.filing_reference IS DISTINCT FROM OLD.filing_reference THEN RAISE EXCEPTION 'filing is fixed'; END IF;
  IF OLD.payment_transaction IS NOT NULL AND NEW.payment_transaction IS DISTINCT FROM OLD.payment_transaction
     AND EXISTS (SELECT 1 FROM public.payments WHERE transaction_id = OLD.payment_transaction AND status IN ('PAID','PENDING')) THEN
    RAISE EXCEPTION 'payment already prepared';
  END IF;
  IF cardinality(OLD.acts_document_ids) > 0 AND (NEW.acts_document_ids IS DISTINCT FROM OLD.acts_document_ids OR NEW.acts_basis IS DISTINCT FROM OLD.acts_basis OR NEW.acts_generated_at IS DISTINCT FROM OLD.acts_generated_at OR NEW.template_fingerprint IS DISTINCT FROM OLD.template_fingerprint) THEN
    RAISE EXCEPTION 'acts are fixed';
  END IF;
  IF cardinality(NEW.acts_document_ids) > 0 AND cardinality(OLD.acts_document_ids) = 0 THEN
    IF NEW.payment_transaction IS NULL OR NOT EXISTS (SELECT 1 FROM public.payments WHERE transaction_id = NEW.payment_transaction AND status = 'PAID') THEN
      RAISE EXCEPTION 'acts need a confirmed payment';
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(NEW.acts_document_ids) AS d(id) WHERE NOT EXISTS (SELECT 1 FROM public.documents WHERE documents.id = d.id AND documents.business_id = NEW.business_id)) THEN
      RAISE EXCEPTION 'acts not in business';
    END IF;
    IF coalesce(NEW.acts_basis, '') = '' OR NEW.acts_generated_at IS NULL THEN RAISE EXCEPTION 'acts basis missing'; END IF;
    -- Modèle validé par un juriste local : la dernière décision sur cette empreinte doit être une validation.
    IF NEW.template_fingerprint IS NULL OR coalesce((SELECT v.decision FROM public.act_template_validations v
         WHERE v.country = NEW.country AND v.change_type = NEW.change_type AND v.fingerprint = NEW.template_fingerprint
         ORDER BY v.created_at DESC LIMIT 1), '') <> 'APPROVED' THEN
      RAISE EXCEPTION 'act template not validated by a local jurist';
    END IF;
  END IF;
  IF NEW.decision_document_id IS NOT NULL AND NEW.decision_document_id = ANY(NEW.acts_document_ids) THEN RAISE EXCEPTION 'decision must be the signed copy, not the draft'; END IF;
  IF NEW.proof_document_id IS NOT NULL AND NEW.proof_document_id = ANY(NEW.acts_document_ids) THEN RAISE EXCEPTION 'proof must be an official document'; END IF;
  IF NEW.status <> OLD.status THEN
    prev_status := OLD.status;
    allowed := CASE prev_status
      WHEN 'SUBMITTED' THEN NEW.status IN ('QUOTED','CANCELLED','REJECTED')
      WHEN 'QUOTED' THEN NEW.status IN ('ACTS_DRAFTED','SIGNED','CANCELLED','REJECTED')
      WHEN 'ACTS_DRAFTED' THEN NEW.status IN ('SIGNED','CANCELLED','REJECTED')
      WHEN 'SIGNED' THEN NEW.status IN ('FILED','REJECTED')
      WHEN 'FILED' THEN NEW.status IN ('APPLIED','REJECTED')
      ELSE false END;
    IF NOT allowed THEN RAISE EXCEPTION 'transition % -> % refused', OLD.status, NEW.status; END IF;
    IF NEW.status = 'QUOTED' AND NEW.requester_role = 'MANDATARY' AND NEW.mandate_checked_at IS NULL THEN RAISE EXCEPTION 'mandate not checked'; END IF;
    IF NEW.status = 'ACTS_DRAFTED' AND cardinality(NEW.acts_document_ids) = 0 THEN RAISE EXCEPTION 'acts missing'; END IF;
    IF NEW.status = 'CANCELLED' AND OLD.payment_transaction IS NOT NULL AND EXISTS (SELECT 1 FROM public.payments WHERE transaction_id = OLD.payment_transaction AND status = 'PAID') THEN
      RAISE EXCEPTION 'paid request cannot be cancelled by the client';
    END IF;
  END IF;
  NEW.updated_at := now();
  NEW.revision := OLD.revision + 1;
  RETURN NEW;
END; $$;