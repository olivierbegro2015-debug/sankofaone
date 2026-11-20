ALTER TABLE public.financial_statement_cases ADD COLUMN IF NOT EXISTS payment_transaction text;
ALTER TABLE public.financial_statement_cases ADD COLUMN IF NOT EXISTS paid_at timestamptz;
ALTER TABLE public.financial_statement_cases ADD COLUMN IF NOT EXISTS corrections_included integer NOT NULL DEFAULT 1 CHECK (corrections_included >= 0);
COMMENT ON COLUMN public.financial_statement_cases.corrections_included IS 'Correction rounds requested by the professional that are included in the price (owner choice: 1); more rounds are quoted.';

-- Lot 4 : paiement unique d'un dossier d'états financiers (prix serveur, sans remise, sans abonnement).
CREATE OR REPLACE FUNCTION public.prepare_ef_payment(p_user uuid, p_case uuid, p_transaction text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c public.financial_statement_cases; existing public.payments; pay public.payments; v_product text; v_amount integer;
BEGIN
  SELECT * INTO c FROM public.financial_statement_cases WHERE id = p_case FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'case not found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = c.business_id AND role = 'OWNER') THEN RAISE EXCEPTION 'business not owned'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.feature_switches WHERE key = 'ef_payments' AND enabled) THEN RAISE EXCEPTION 'payments closed'; END IF;
  IF c.status = 'ANNULE' THEN RAISE EXCEPTION 'case cancelled'; END IF;
  IF c.paid_at IS NOT NULL THEN RAISE EXCEPTION 'already paid'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.financial_statement_versions WHERE case_id = c.id) THEN RAISE EXCEPTION 'no statements'; END IF;
  IF c.payment_transaction IS NOT NULL THEN
    SELECT * INTO existing FROM public.payments WHERE transaction_id = c.payment_transaction;
    IF FOUND AND existing.status IN ('PAID','PENDING') THEN
      RETURN jsonb_build_object('existing', true, 'transaction', existing.transaction_id, 'status', existing.status);
    END IF;
  END IF;
  v_product := CASE c.regime WHEN 'SMT' THEN 'EF_SMT' WHEN 'NORMAL' THEN 'EF_SN' ELSE NULL END;
  v_amount := CASE c.regime WHEN 'SMT' THEN 75000 WHEN 'NORMAL' THEN 150000 ELSE NULL END;
  IF v_product IS NULL THEN RAISE EXCEPTION 'invalid regime'; END IF;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, transaction_id, target_id)
    VALUES (p_user, c.business_id, v_product, v_amount, 0, p_transaction, c.id) RETURNING * INTO pay;
  UPDATE public.financial_statement_cases SET payment_transaction = p_transaction, updated_at = now() WHERE id = c.id;
  RETURN jsonb_build_object('existing', false, 'transaction', p_transaction, 'amount', pay.amount, 'product', v_product);
END; $$;
REVOKE ALL ON FUNCTION public.prepare_ef_payment(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_ef_payment(uuid, uuid, text) TO service_role;

-- Un paiement confirmé marque le dossier payé et le rend prêt pour la revue (jamais validé ni déposé).
CREATE OR REPLACE FUNCTION public.apply_booking_payment()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NEW.status = 'PAID' AND OLD.status <> 'PAID' AND NEW.target_id IS NOT NULL THEN
    IF NEW.product = 'APPOINTMENT' THEN
      UPDATE public.expert_appointments SET booking_paid_at = now(), updated_at = now() WHERE id = NEW.target_id;
    ELSIF NEW.product = 'SERVICE' THEN
      UPDATE public.service_orders SET status = 'PAID', booking_paid_at = now(), updated_at = now() WHERE id = NEW.target_id AND status = 'AWAITING_PAYMENT';
      INSERT INTO public.notifications(user_id, business_id, title, body)
        SELECT partner_user_id, business_id, 'Nouvelle commande payée', 'Une commande « ' || title || ' » attend ton acceptation.' FROM public.service_orders WHERE id = NEW.target_id;
    ELSIF NEW.product IN ('EF_SMT', 'EF_SN') THEN
      UPDATE public.financial_statement_cases
        SET paid_at = now(), updated_at = now(), revision = revision + 1,
            status = CASE WHEN status IN ('BROUILLON','DONNEES_EN_ATTENTE','PRECONTROLE','ANOMALIES_A_CORRIGER') THEN 'PRET_POUR_REVUE' ELSE status END
        WHERE id = NEW.target_id AND paid_at IS NULL AND payment_transaction = NEW.transaction_id;
      INSERT INTO public.notifications(user_id, business_id, title, body)
        VALUES (NEW.user_id, NEW.business_id, 'États financiers payés', 'Ton dossier est prêt pour la revue d’un professionnel. Rien n’est validé ni déposé à ce stade.');
    END IF;
  END IF;
  RETURN NEW;
END; $function$;