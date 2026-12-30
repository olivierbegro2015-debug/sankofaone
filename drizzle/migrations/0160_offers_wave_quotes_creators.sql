-- Cahier « Offres et Wave » (30 déc. 2026), ajout autorisé par Olivier à 11:02 : devis et campagnes créateurs.
CREATE TABLE public.service_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('OSC','FORM','GROUP','INSTITUTION')),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  category text,
  country text NOT NULL DEFAULT 'CI',
  client_request_id uuid NOT NULL UNIQUE,
  contact_name text,
  contact text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','QUOTED','CANCELLED','REJECTED')),
  floor_amount integer NOT NULL DEFAULT 0 CHECK (floor_amount >= 0),
  amount integer CHECK (amount IS NULL OR amount > 0),
  scope text,
  version integer NOT NULL DEFAULT 0,
  valid_until date,
  quoted_by uuid,
  quoted_at timestamptz,
  accepted_version integer,
  accepted_at timestamptz,
  payment_transaction text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT service_quotes_quoted_complete CHECK (status <> 'QUOTED' OR (amount IS NOT NULL AND amount >= floor_amount AND valid_until IS NOT NULL AND version > 0))
);
CREATE INDEX service_quotes_business ON public.service_quotes(business_id, created_at DESC);
CREATE INDEX service_quotes_user ON public.service_quotes(user_id, created_at DESC);
CREATE INDEX service_quotes_status ON public.service_quotes(status, created_at DESC);
GRANT ALL ON public.service_quotes TO service_role;
ALTER TABLE public.service_quotes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.service_quote_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quote_id uuid NOT NULL REFERENCES public.service_quotes(id),
  actor_id uuid,
  action text NOT NULL,
  version integer NOT NULL DEFAULT 0,
  amount integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX service_quote_events_quote ON public.service_quote_events(quote_id, created_at);
GRANT ALL ON public.service_quote_events TO service_role;
ALTER TABLE public.service_quote_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.service_quote_events_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN RAISE EXCEPTION 'quote events are append-only'; END; $$;
CREATE TRIGGER service_quote_events_no_change BEFORE UPDATE OR DELETE ON public.service_quote_events FOR EACH ROW EXECUTE FUNCTION public.service_quote_events_append_only();

-- Un devis dont le paiement est en cours ou confirmé ne change plus de prix.
CREATE OR REPLACE FUNCTION public.service_quotes_guard() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF OLD.payment_transaction IS NOT NULL AND (NEW.amount IS DISTINCT FROM OLD.amount OR NEW.version <> OLD.version OR NEW.status <> OLD.status OR NEW.payment_transaction IS DISTINCT FROM OLD.payment_transaction)
     AND EXISTS (SELECT 1 FROM public.payments WHERE transaction_id = OLD.payment_transaction AND status IN ('PAID','PENDING')) THEN
    RAISE EXCEPTION 'quote payment already prepared';
  END IF;
  IF NEW.floor_amount < OLD.floor_amount THEN RAISE EXCEPTION 'floor cannot be lowered'; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END; $$;
CREATE TRIGGER service_quotes_guard BEFORE UPDATE ON public.service_quotes FOR EACH ROW EXECUTE FUNCTION public.service_quotes_guard();

CREATE OR REPLACE FUNCTION public.prepare_quote_payment(p_user uuid, p_quote uuid, p_transaction text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE q public.service_quotes; existing public.payments; pay public.payments; vat_bp integer := 0; vat integer := 0;
BEGIN
  SELECT * INTO q FROM public.service_quotes WHERE id = p_quote FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'quote not found'; END IF;
  IF q.kind NOT IN ('OSC','FORM') OR q.business_id IS NULL THEN RAISE EXCEPTION 'quote not payable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = q.business_id AND role = 'OWNER') THEN RAISE EXCEPTION 'business not owned'; END IF;
  IF q.payment_transaction IS NOT NULL THEN
    SELECT * INTO existing FROM public.payments WHERE transaction_id = q.payment_transaction;
    IF FOUND AND existing.status IN ('PAID','PENDING') THEN
      RETURN jsonb_build_object('existing', true, 'transaction', existing.transaction_id, 'status', existing.status);
    END IF;
  END IF;
  IF q.status <> 'QUOTED' OR q.accepted_version IS DISTINCT FROM q.version THEN RAISE EXCEPTION 'quote not accepted'; END IF;
  IF q.valid_until < current_date THEN RAISE EXCEPTION 'quote expired'; END IF;
  IF q.amount < q.floor_amount THEN RAISE EXCEPTION 'below floor'; END IF;
  IF EXISTS (SELECT 1 FROM public.payments WHERE business_id = q.business_id AND product = 'FORMALISATION' AND status = 'PAID') THEN RAISE EXCEPTION 'already paid'; END IF;
  SELECT coalesce((SELECT v.rate_bp FROM public.vat_rates v JOIN public.businesses b ON b.country = v.country WHERE b.id = q.business_id), 0) INTO vat_bp;
  vat := round(q.amount::numeric * vat_bp / 10000)::integer;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, transaction_id, vat_amount, vat_rate_bp)
    VALUES (p_user, q.business_id, 'FORMALISATION', q.amount + vat, 0, p_transaction, vat, vat_bp) RETURNING * INTO pay;
  UPDATE public.service_quotes SET payment_transaction = p_transaction WHERE id = q.id;
  RETURN jsonb_build_object('existing', false, 'transaction', p_transaction, 'amount', pay.amount, 'vatRateBp', pay.vat_rate_bp);
END; $function$;
REVOKE ALL ON FUNCTION public.prepare_quote_payment(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_quote_payment(uuid, uuid, text) TO service_role;
REVOKE ALL ON FUNCTION public.service_quotes_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.service_quote_events_append_only() FROM PUBLIC, anon, authenticated;

-- Programme créateurs : préparation seulement. Aucune campagne ne peut être active tant que le code
-- n'est pas relié au paiement (le statut ACTIVE n'existe pas encore).
CREATE TABLE public.creators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL,
  country text NOT NULL DEFAULT 'CI',
  contact text,
  channels text,
  status text NOT NULL DEFAULT 'CANDIDATE' CHECK (status IN ('CANDIDATE','ACTIVE','SUSPENDED','CLOSED')),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.creators TO service_role;
ALTER TABLE public.creators ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.creator_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES public.creators(id),
  code text NOT NULL CHECK (code ~ '^[A-Z0-9]{3,20}$'),
  name text NOT NULL,
  product text NOT NULL CHECK (product IN ('TPE','PME','TPE_AN','PME_AN','FORMALISATION')),
  starts_on date NOT NULL,
  ends_on date NOT NULL CHECK (ends_on >= starts_on),
  discount_type text NOT NULL CHECK (discount_type IN ('NONE','PERCENT','FIXED')),
  discount_value integer NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  max_discount integer NOT NULL DEFAULT 0 CHECK (max_discount >= 0),
  commission_type text NOT NULL CHECK (commission_type IN ('NONE','PERCENT','FIXED')),
  commission_value integer NOT NULL DEFAULT 0 CHECK (commission_value >= 0),
  max_uses integer NOT NULL CHECK (max_uses > 0),
  discount_budget integer NOT NULL CHECK (discount_budget >= 0),
  commission_budget integer NOT NULL CHECK (commission_budget >= 0),
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','SUSPENDED','CLOSED')),
  version integer NOT NULL DEFAULT 1,
  approved_by uuid,
  approved_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX creator_campaigns_code ON public.creator_campaigns (upper(code));
CREATE INDEX creator_campaigns_creator ON public.creator_campaigns (creator_id);
GRANT ALL ON public.creator_campaigns TO service_role;
ALTER TABLE public.creator_campaigns ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.prepare_sankofa_payment(p_user uuid, p_product text, p_transaction text, p_business uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE base_amount integer; payable_amount integer; can_discount boolean; youth_ok boolean; youth_pct integer := 0; source text; result public.payments; vat_bp integer := 0; vat integer := 0;
BEGIN
  base_amount := CASE p_product WHEN 'FORMALISATION' THEN (
      SELECT CASE upper(coalesce(b.legal_form, ''))
        WHEN 'EI' THEN 20000 WHEN 'SARL' THEN 35000 WHEN 'SARLU' THEN 35000 WHEN 'SAS' THEN 50000 WHEN 'SASU' THEN 50000
        WHEN 'GIE' THEN 40000 WHEN 'SCOOPS' THEN 50000 WHEN 'COOP-CA' THEN 50000 WHEN 'SA' THEN 150000 WHEN 'SUCCURSALE' THEN 100000 WHEN 'BUREAU_REP' THEN 150000 WHEN 'FILIALE_ETR' THEN 150000
        ELSE -1 END FROM public.businesses b WHERE b.id = p_business)
    WHEN 'TPE' THEN 5000 WHEN 'PME' THEN 15000 WHEN 'TPE_AN' THEN 50000 WHEN 'PME_AN' THEN 150000 WHEN 'MODIFICATION' THEN 20000 ELSE NULL END;
  IF base_amount IS NULL THEN RAISE EXCEPTION 'invalid product'; END IF;
  IF p_business IS NULL OR NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = p_business AND role = 'OWNER') THEN
    RAISE EXCEPTION 'business not owned';
  END IF;
  -- Association, ONG, fondation, SCI ou forme sans prix : jamais de prix générique, devis obligatoire.
  IF base_amount < 0 THEN RAISE EXCEPTION 'quote required'; END IF;
  PERFORM 1 FROM public.profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile missing'; END IF;
  PERFORM public.cancel_stale_youth_payments(p_user);
  youth_ok := EXISTS(SELECT 1 FROM public.feature_switches WHERE key = 'youth_card_discounts' AND enabled)
    AND EXISTS(SELECT 1 FROM public.youth_card_links WHERE user_id = p_user AND status = 'verified' AND (valid_until IS NULL OR valid_until >= current_date))
    AND EXISTS(SELECT 1 FROM public.businesses WHERE id = p_business AND country = 'CI');
  IF youth_ok THEN youth_pct := 50; END IF;
  can_discount := EXISTS(SELECT 1 FROM public.referrals WHERE referred_id=p_user AND status='PENDING')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND status='PAID')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND discount > 0 AND status IN ('PENDING','PAID'));
  IF youth_pct > 0 THEN
    payable_amount := base_amount * (100 - youth_pct) / 100; source := 'youth_card';
  ELSIF can_discount THEN
    payable_amount := base_amount * 9 / 10; source := 'referral';
  ELSE
    payable_amount := base_amount; source := NULL;
  END IF;
  SELECT coalesce((SELECT v.rate_bp FROM public.vat_rates v JOIN public.businesses b ON b.country = v.country WHERE b.id = p_business), 0) INTO vat_bp;
  vat := round(payable_amount::numeric * vat_bp / 10000)::integer;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, discount_source, transaction_id, vat_amount, vat_rate_bp)
    VALUES(p_user, p_business, p_product, payable_amount + vat, base_amount-payable_amount, source, p_transaction, vat, vat_bp) RETURNING * INTO result;
  RETURN jsonb_build_object('id', result.id, 'amount', result.amount, 'discount', result.discount, 'discountSource', result.discount_source, 'vat', result.vat_amount, 'vatRateBp', result.vat_rate_bp);
END; $function$;
REVOKE ALL ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.prepare_corporate_change_payment(p_user uuid, p_change uuid, p_transaction text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE ch public.corporate_change_requests; existing public.payments; reserved jsonb; pay public.payments; is_owner boolean; is_mandatary boolean;
  complex boolean; payable integer; source text; vat_bp integer := 0; vat integer := 0;
BEGIN
  SELECT * INTO ch FROM public.corporate_change_requests WHERE id = p_change FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'change not found'; END IF;
  is_owner := EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = ch.business_id AND role = 'OWNER');
  is_mandatary := NOT is_owner AND ch.requester_role = 'MANDATARY' AND ch.created_by = p_user AND ch.mandate_checked_at IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = ch.business_id);
  IF NOT is_owner AND NOT is_mandatary THEN RAISE EXCEPTION 'business not owned'; END IF;
  IF ch.status NOT IN ('QUOTED','ACTS_DRAFTED','SIGNED') THEN RAISE EXCEPTION 'change not payable'; END IF;
  IF ch.payment_transaction IS NOT NULL THEN
    SELECT * INTO existing FROM public.payments WHERE transaction_id = ch.payment_transaction;
    IF FOUND AND existing.status IN ('PAID','PENDING') THEN
      RETURN jsonb_build_object('existing', true, 'transaction', existing.transaction_id, 'status', existing.status);
    END IF;
  END IF;
  complex := ch.change_type IN ('CAPITAL','CESSION','REDUCTION','DISSOLUTION','CLOTURE');
  IF is_owner AND NOT complex THEN
    reserved := public.prepare_sankofa_payment(p_user, 'MODIFICATION', p_transaction, ch.business_id);
  ELSE
    -- Prix écrit sur la demande (devis pour une modification complexe). Mandataire : aucune remise.
    payable := ch.sankofa_fee; source := NULL;
    IF is_owner THEN
      PERFORM 1 FROM public.profiles WHERE id = p_user FOR UPDATE;
      PERFORM public.cancel_stale_youth_payments(p_user);
      IF EXISTS(SELECT 1 FROM public.feature_switches WHERE key = 'youth_card_discounts' AND enabled)
        AND EXISTS(SELECT 1 FROM public.youth_card_links WHERE user_id = p_user AND status = 'verified' AND (valid_until IS NULL OR valid_until >= current_date))
        AND EXISTS(SELECT 1 FROM public.businesses WHERE id = ch.business_id AND country = 'CI') THEN
        payable := ch.sankofa_fee / 2; source := 'youth_card';
      ELSIF EXISTS(SELECT 1 FROM public.referrals WHERE referred_id = p_user AND status = 'PENDING')
        AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id = p_user AND status = 'PAID')
        AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id = p_user AND discount > 0 AND status IN ('PENDING','PAID')) THEN
        payable := ch.sankofa_fee * 9 / 10; source := 'referral';
      END IF;
    END IF;
    SELECT coalesce((SELECT v.rate_bp FROM public.vat_rates v JOIN public.businesses b ON b.country = v.country WHERE b.id = ch.business_id), 0) INTO vat_bp;
    vat := round(payable::numeric * vat_bp / 10000)::integer;
    INSERT INTO public.payments(user_id, business_id, product, amount, discount, discount_source, transaction_id, vat_amount, vat_rate_bp)
      VALUES (p_user, ch.business_id, 'MODIFICATION', payable + vat, ch.sankofa_fee - payable, source, p_transaction, vat, vat_bp) RETURNING * INTO pay;
    reserved := jsonb_build_object('id', pay.id, 'amount', pay.amount, 'discount', pay.discount, 'discountSource', pay.discount_source, 'vat', pay.vat_amount, 'vatRateBp', pay.vat_rate_bp);
  END IF;
  UPDATE public.corporate_change_requests SET payment_transaction = p_transaction WHERE id = ch.id;
  RETURN reserved || jsonb_build_object('existing', false, 'transaction', p_transaction);
END; $function$;
REVOKE ALL ON FUNCTION public.prepare_corporate_change_payment(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_corporate_change_payment(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.corporate_change_requests_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE allowed boolean; prev_status text;
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'change requests are never deleted'; END IF;
  IF NEW.business_id <> OLD.business_id OR NEW.change_type <> OLD.change_type OR NEW.client_request_id <> OLD.client_request_id
     OR NEW.country <> OLD.country OR NEW.legal_form <> OLD.legal_form OR NEW.answers <> OLD.answers
     -- Cahier du 30 déc. 2026 : une modification complexe reçoit son prix (au moins 50 000) avec le devis, une seule fois.
     OR (NEW.sankofa_fee <> OLD.sankofa_fee AND NOT (OLD.status = 'SUBMITTED' AND NEW.status = 'QUOTED' AND OLD.payment_transaction IS NULL
         AND OLD.change_type IN ('CAPITAL','CESSION','REDUCTION','DISSOLUTION','CLOTURE') AND NEW.sankofa_fee >= 50000))
     OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at
     OR NEW.requester_role IS DISTINCT FROM OLD.requester_role OR NEW.mandate_document_id IS DISTINCT FROM OLD.mandate_document_id OR NEW.mandator_name IS DISTINCT FROM OLD.mandator_name THEN
    RAISE EXCEPTION 'request content is fixed';
  END IF;
  IF OLD.status IN ('APPLIED','CANCELLED','REJECTED') THEN RAISE EXCEPTION 'request is closed'; END IF;
  IF OLD.status = 'SUBMITTED' AND NEW.status = 'QUOTED' AND OLD.change_type IN ('CAPITAL','CESSION','REDUCTION','DISSOLUTION','CLOTURE') AND NEW.sankofa_fee < 50000 THEN
    RAISE EXCEPTION 'complex change needs a quoted fee';
  END IF;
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
END; $function$;
