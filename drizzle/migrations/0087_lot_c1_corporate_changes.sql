CREATE TABLE public.corporate_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  change_type text NOT NULL CHECK (change_type IN ('SIEGE','GERANT','CAPITAL','CESSION','NOM','ACTIVITE','REDUCTION','DISSOLUTION')),
  status text NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','QUOTED','ACTS_DRAFTED','SIGNED','FILED','APPLIED','CANCELLED','REJECTED')),
  client_request_id uuid NOT NULL,
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  legal_form text NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  sankofa_fee integer NOT NULL CHECK (sankofa_fee > 0),
  registry_fee integer CHECK (registry_fee >= 0),
  registry_fee_reference text,
  registry_fee_document_id uuid REFERENCES public.documents(id),
  registry_fee_recorded_by uuid,
  registry_fee_recorded_at timestamptz,
  payment_transaction text UNIQUE,
  rule_key text,
  rule_version_id uuid REFERENCES public.regulatory_rule_versions(id),
  rule_version integer,
  rule_checksum text,
  rule_reference_date date,
  decision_document_id uuid REFERENCES public.documents(id),
  filing_reference text,
  filed_by uuid,
  filed_at timestamptz,
  proof_document_id uuid REFERENCES public.documents(id),
  proof_checked_by uuid,
  proof_checked_at timestamptz,
  authenticity_note text,
  applied_at timestamptz,
  closed_reason text,
  closed_by uuid,
  closed_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revision integer NOT NULL DEFAULT 1,
  UNIQUE (business_id, client_request_id),
  CHECK ((registry_fee IS NULL) = (registry_fee_reference IS NULL)),
  CHECK (status NOT IN ('FILED','APPLIED') OR (registry_fee IS NOT NULL AND decision_document_id IS NOT NULL AND filing_reference IS NOT NULL)),
  CHECK (status <> 'APPLIED' OR (proof_document_id IS NOT NULL AND proof_checked_by IS NOT NULL AND applied_at IS NOT NULL))
);
CREATE UNIQUE INDEX corporate_change_requests_one_open ON public.corporate_change_requests(business_id, change_type) WHERE status NOT IN ('APPLIED','CANCELLED','REJECTED');
CREATE INDEX corporate_change_requests_status ON public.corporate_change_requests(status, created_at DESC);
GRANT ALL ON public.corporate_change_requests TO service_role;
ALTER TABLE public.corporate_change_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.corporate_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  change_id uuid NOT NULL REFERENCES public.corporate_change_requests(id),
  field text NOT NULL,
  before_value text,
  after_value text NOT NULL,
  effective_date date NOT NULL,
  proof_document_id uuid NOT NULL REFERENCES public.documents(id),
  applied_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (change_id, field)
);
CREATE INDEX corporate_events_business ON public.corporate_events(business_id, created_at DESC);
GRANT ALL ON public.corporate_events TO service_role;
ALTER TABLE public.corporate_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.corporate_events_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN RAISE EXCEPTION 'corporate events are append-only'; END; $$;
CREATE TRIGGER corporate_events_no_change BEFORE UPDATE OR DELETE ON public.corporate_events FOR EACH ROW EXECUTE FUNCTION public.corporate_events_append_only();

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
    IF NEW.status = 'CANCELLED' AND OLD.payment_transaction IS NOT NULL AND EXISTS (SELECT 1 FROM public.payments WHERE transaction_id = OLD.payment_transaction AND status = 'PAID') THEN
      RAISE EXCEPTION 'paid request cannot be cancelled by the client';
    END IF;
  END IF;
  NEW.updated_at := now();
  NEW.revision := OLD.revision + 1;
  RETURN NEW;
END; $$;
CREATE TRIGGER corporate_change_requests_guard BEFORE UPDATE OR DELETE ON public.corporate_change_requests FOR EACH ROW EXECUTE FUNCTION public.corporate_change_requests_guard();

-- Prix serveur : ajoute MODIFICATION (honoraires Sankofa par modification, frais du tribunal à part).
CREATE OR REPLACE FUNCTION public.prepare_sankofa_payment(p_user uuid, p_product text, p_transaction text, p_business uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE base_amount integer; payable_amount integer; can_discount boolean; result public.payments;
BEGIN
  base_amount := CASE p_product WHEN 'FORMALISATION' THEN 20000 WHEN 'TPE' THEN 5000 WHEN 'PME' THEN 15000 WHEN 'MODIFICATION' THEN 20000 ELSE NULL END;
  IF base_amount IS NULL THEN RAISE EXCEPTION 'invalid product'; END IF;
  IF p_business IS NULL OR NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = p_business AND role = 'OWNER') THEN
    RAISE EXCEPTION 'business not owned';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile missing'; END IF;
  can_discount := EXISTS(SELECT 1 FROM public.referrals WHERE referred_id=p_user AND status='PENDING')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND status='PAID')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND discount > 0 AND status IN ('PENDING','PAID'));
  payable_amount := CASE WHEN can_discount THEN base_amount * 9 / 10 ELSE base_amount END;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, transaction_id)
    VALUES(p_user, p_business, p_product, payable_amount, base_amount-payable_amount, p_transaction) RETURNING * INTO result;
  RETURN jsonb_build_object('id', result.id, 'amount', result.amount, 'discount', result.discount);
END; $$;
REVOKE ALL ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) TO service_role;

-- Paiement des honoraires d'une demande précise : verrou sur la demande, un seul paiement en cours ou payé.
CREATE OR REPLACE FUNCTION public.prepare_corporate_change_payment(p_user uuid, p_change uuid, p_transaction text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE ch public.corporate_change_requests; existing public.payments; reserved jsonb;
BEGIN
  SELECT * INTO ch FROM public.corporate_change_requests WHERE id = p_change FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'change not found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = ch.business_id AND role = 'OWNER') THEN RAISE EXCEPTION 'business not owned'; END IF;
  IF ch.status NOT IN ('QUOTED','ACTS_DRAFTED','SIGNED') THEN RAISE EXCEPTION 'change not payable'; END IF;
  IF ch.payment_transaction IS NOT NULL THEN
    SELECT * INTO existing FROM public.payments WHERE transaction_id = ch.payment_transaction;
    IF FOUND AND existing.status IN ('PAID','PENDING') THEN
      RETURN jsonb_build_object('existing', true, 'transaction', existing.transaction_id, 'status', existing.status);
    END IF;
  END IF;
  reserved := public.prepare_sankofa_payment(p_user, 'MODIFICATION', p_transaction, ch.business_id);
  UPDATE public.corporate_change_requests SET payment_transaction = p_transaction WHERE id = ch.id;
  RETURN reserved || jsonb_build_object('existing', false, 'transaction', p_transaction);
END; $$;
REVOKE ALL ON FUNCTION public.prepare_corporate_change_payment(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_corporate_change_payment(uuid, uuid, text) TO service_role;

-- Application à la fiche : seulement après dépôt, honoraires payés, frais du tribunal notés et preuve vérifiée ; tout ou rien.
CREATE OR REPLACE FUNCTION public.apply_corporate_change(p_change uuid, p_actor uuid, p_proof uuid, p_note text, p_events jsonb, p_city text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE ch public.corporate_change_requests; ev jsonb; n integer := 0;
BEGIN
  SELECT * INTO ch FROM public.corporate_change_requests WHERE id = p_change FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'change not found'; END IF;
  IF ch.status <> 'FILED' THEN RAISE EXCEPTION 'change not filed'; END IF;
  IF ch.created_by = p_actor THEN RAISE EXCEPTION 'requester cannot verify own proof'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.payments WHERE transaction_id = ch.payment_transaction AND status = 'PAID') THEN RAISE EXCEPTION 'fee not paid'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.documents WHERE id = p_proof AND business_id = ch.business_id) THEN RAISE EXCEPTION 'proof not in business'; END IF;
  IF p_proof = ch.decision_document_id THEN RAISE EXCEPTION 'proof must be the official document'; END IF;
  IF jsonb_typeof(p_events) <> 'array' OR jsonb_array_length(p_events) = 0 THEN RAISE EXCEPTION 'no events'; END IF;
  FOR ev IN SELECT * FROM jsonb_array_elements(p_events) LOOP
    INSERT INTO public.corporate_events(business_id, change_id, field, before_value, after_value, effective_date, proof_document_id, applied_by)
      VALUES(ch.business_id, ch.id, ev->>'field', NULLIF(ev->>'before',''), ev->>'after', (ev->>'effectiveDate')::date, p_proof, p_actor);
    n := n + 1;
  END LOOP;
  IF p_city IS NOT NULL AND length(trim(p_city)) > 0 THEN UPDATE public.businesses SET city = trim(p_city) WHERE id = ch.business_id; END IF;
  UPDATE public.corporate_change_requests SET status = 'APPLIED', proof_document_id = p_proof, proof_checked_by = p_actor, proof_checked_at = now(), authenticity_note = p_note, applied_at = now() WHERE id = ch.id;
  RETURN jsonb_build_object('events', n);
END; $$;
REVOKE ALL ON FUNCTION public.apply_corporate_change(uuid, uuid, uuid, text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_corporate_change(uuid, uuid, uuid, text, jsonb, text) TO service_role;