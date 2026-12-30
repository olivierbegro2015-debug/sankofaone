-- Devis : une seule demande ouverte par entreprise et une seule réservation de paiement par dossier.
CREATE UNIQUE INDEX service_quotes_one_request ON public.service_quotes (business_id) WHERE status = 'REQUESTED' AND business_id IS NOT NULL;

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
  -- Un seul paiement de création à la fois par entreprise, quel que soit le devis.
  PERFORM 1 FROM public.businesses WHERE id = q.business_id FOR UPDATE;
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
  IF EXISTS (SELECT 1 FROM public.payments WHERE business_id = q.business_id AND product = 'FORMALISATION' AND status = 'PENDING') THEN RAISE EXCEPTION 'payment in progress'; END IF;
  SELECT coalesce((SELECT v.rate_bp FROM public.vat_rates v JOIN public.businesses b ON b.country = v.country WHERE b.id = q.business_id), 0) INTO vat_bp;
  vat := round(q.amount::numeric * vat_bp / 10000)::integer;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, transaction_id, vat_amount, vat_rate_bp)
    VALUES (p_user, q.business_id, 'FORMALISATION', q.amount + vat, 0, p_transaction, vat, vat_bp) RETURNING * INTO pay;
  UPDATE public.service_quotes SET payment_transaction = p_transaction WHERE id = q.id;
  RETURN jsonb_build_object('existing', false, 'transaction', p_transaction, 'amount', pay.amount, 'vatRateBp', pay.vat_rate_bp);
END; $function$;
REVOKE ALL ON FUNCTION public.prepare_quote_payment(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_quote_payment(uuid, uuid, text) TO service_role;
