ALTER TABLE public.corporate_change_requests
  ADD COLUMN IF NOT EXISTS acts_document_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS acts_basis text,
  ADD COLUMN IF NOT EXISTS acts_generated_at timestamptz,
  ADD COLUMN IF NOT EXISTS acts_claimed_at timestamptz;

COMMENT ON COLUMN public.corporate_change_requests.acts_document_ids IS 'Draft acts (PDF + Word) produced automatically after the Sankofa fee is paid; fixed once set.';
COMMENT ON COLUMN public.corporate_change_requests.acts_claimed_at IS 'Short claim taken before producing acts, so two requests never produce them twice.';

CREATE OR REPLACE FUNCTION public.corporate_change_requests_guard() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE allowed boolean; prev_status text;
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'change requests are never deleted'; END IF;
  IF NEW.business_id <> OLD.business_id OR NEW.change_type <> OLD.change_type OR NEW.client_request_id <> OLD.client_request_id
     OR NEW.country <> OLD.country OR NEW.legal_form <> OLD.legal_form OR NEW.answers <> OLD.answers OR NEW.sankofa_fee <> OLD.sankofa_fee
     OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'request content is fixed';
  END IF;
  IF OLD.status IN ('APPLIED','CANCELLED','REJECTED') THEN RAISE EXCEPTION 'request is closed'; END IF;
  IF OLD.registry_fee IS NOT NULL AND (NEW.registry_fee IS DISTINCT FROM OLD.registry_fee OR NEW.registry_fee_reference IS DISTINCT FROM OLD.registry_fee_reference OR NEW.registry_fee_document_id IS DISTINCT FROM OLD.registry_fee_document_id) THEN
    RAISE EXCEPTION 'registry fee is fixed';
  END IF;
  IF OLD.rule_version_id IS NOT NULL AND (NEW.rule_version_id IS DISTINCT FROM OLD.rule_version_id OR NEW.rule_checksum IS DISTINCT FROM OLD.rule_checksum OR NEW.rule_reference_date IS DISTINCT FROM OLD.rule_reference_date) THEN
    RAISE EXCEPTION 'applied rule is fixed';
  END IF;
  IF OLD.decision_document_id IS NOT NULL AND NEW.decision_document_id IS DISTINCT FROM OLD.decision_document_id THEN RAISE EXCEPTION 'decision is fixed'; END IF;
  IF OLD.filing_reference IS NOT NULL AND NEW.filing_reference IS DISTINCT FROM OLD.filing_reference THEN RAISE EXCEPTION 'filing is fixed'; END IF;
  IF OLD.payment_transaction IS NOT NULL AND NEW.payment_transaction IS DISTINCT FROM OLD.payment_transaction
     AND EXISTS (SELECT 1 FROM public.payments WHERE transaction_id = OLD.payment_transaction AND status IN ('PAID','PENDING')) THEN
    RAISE EXCEPTION 'payment already prepared';
  END IF;
  -- Actes automatiques : une seule fois, après paiement confirmé, dans le coffre de la même entreprise, puis figés.
  IF cardinality(OLD.acts_document_ids) > 0 AND (NEW.acts_document_ids IS DISTINCT FROM OLD.acts_document_ids OR NEW.acts_basis IS DISTINCT FROM OLD.acts_basis OR NEW.acts_generated_at IS DISTINCT FROM OLD.acts_generated_at) THEN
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
    IF NEW.status = 'ACTS_DRAFTED' AND cardinality(NEW.acts_document_ids) = 0 THEN RAISE EXCEPTION 'acts missing'; END IF;
    IF NEW.status = 'CANCELLED' AND OLD.payment_transaction IS NOT NULL AND EXISTS (SELECT 1 FROM public.payments WHERE transaction_id = OLD.payment_transaction AND status = 'PAID') THEN
      RAISE EXCEPTION 'paid request cannot be cancelled by the client';
    END IF;
  END IF;
  NEW.updated_at := now();
  NEW.revision := OLD.revision + 1;
  RETURN NEW;
END; $$;