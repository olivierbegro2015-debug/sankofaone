ALTER TABLE public.act_template_validations ALTER COLUMN designation_id DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.act_template_validations_check() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'act template validations are append-only'; END IF;
  IF NEW.designation_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.reviewer_designations d WHERE d.id = NEW.designation_id AND d.user_id = NEW.reviewer_id
                   AND d.revoked_at IS NULL AND 'acts' = ANY(d.rights) AND NEW.country = ANY(d.countries)) THEN
      RAISE EXCEPTION 'only a designated local jurist for this country can validate act templates';
    END IF;
  ELSIF NOT (public.has_role(NEW.reviewer_id, 'admin') AND EXISTS (SELECT 1 FROM public.admin_scopes s WHERE s.user_id = NEW.reviewer_id AND s.scope IN ('ALL', NEW.country))) THEN
    RAISE EXCEPTION 'only a designated local jurist for this country can validate act templates';
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.prepare_corporate_change_payment(p_user uuid, p_change uuid, p_transaction text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE ch public.corporate_change_requests; existing public.payments; reserved jsonb; pay public.payments; is_owner boolean; is_mandatary boolean;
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
  IF is_owner THEN
    reserved := public.prepare_sankofa_payment(p_user, 'MODIFICATION', p_transaction, ch.business_id);
  ELSE
    -- Mandataire vérifié : honoraires fixés sur la demande (prix serveur), sans remise de parrainage.
    INSERT INTO public.payments(user_id, business_id, product, amount, discount, transaction_id)
      VALUES (p_user, ch.business_id, 'MODIFICATION', ch.sankofa_fee, 0, p_transaction) RETURNING * INTO pay;
    reserved := jsonb_build_object('id', pay.id, 'amount', pay.amount, 'discount', 0);
  END IF;
  UPDATE public.corporate_change_requests SET payment_transaction = p_transaction WHERE id = ch.id;
  RETURN reserved || jsonb_build_object('existing', false, 'transaction', p_transaction);
END; $$;
REVOKE ALL ON FUNCTION public.prepare_corporate_change_payment(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_corporate_change_payment(uuid, uuid, text) TO service_role;

-- Changement de nom : la fiche prend le nouveau nom au moment où la demande passe à « fiche mise à jour » (preuve vérifiée).
CREATE OR REPLACE FUNCTION public.corporate_change_apply_name() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.change_type = 'NOM' AND NEW.status = 'APPLIED' AND OLD.status <> 'APPLIED' THEN
    IF length(trim(coalesce(NEW.answers->>'newName', ''))) < 2 THEN RAISE EXCEPTION 'new name missing'; END IF;
    UPDATE public.businesses SET name = trim(NEW.answers->>'newName') WHERE id = NEW.business_id;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.corporate_change_apply_name() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER corporate_change_apply_name AFTER UPDATE OF status ON public.corporate_change_requests
  FOR EACH ROW EXECUTE FUNCTION public.corporate_change_apply_name();