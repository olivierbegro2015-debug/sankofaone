-- Lot A correctif : 0083 était partie de la version 0069 ; on repart de la version à jour (0072, commissions des partenaires)
-- en gardant seulement l'ajout de paid_at. Retour arrière : recréer la fonction depuis 0072.
CREATE OR REPLACE FUNCTION public.finalize_sankofa_payment(p_transaction text, p_status text, p_amount integer, p_currency text, p_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pay public.payments; ref public.referrals; last_pay public.payments; reward_date timestamptz; reward_product text; reward_business uuid;
  partner uuid; rate integer; commission integer;
BEGIN
  SELECT * INTO pay FROM public.payments WHERE transaction_id=p_transaction FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment missing'; END IF;
  IF p_status NOT IN ('PENDING','FAILED','PAID') THEN RAISE EXCEPTION 'invalid status'; END IF;
  IF pay.status <> 'PAID' THEN
    IF p_status='PAID' AND (p_amount <> pay.amount OR p_currency <> pay.currency) THEN RAISE EXCEPTION 'payment mismatch'; END IF;
    UPDATE public.payments SET status=p_status, provider_payload=p_payload, updated_at=now(),
      paid_at = CASE WHEN p_status='PAID' THEN now() ELSE paid_at END WHERE id=pay.id;
    IF p_status='PAID' THEN
      INSERT INTO public.notifications(user_id,title,body) VALUES(pay.user_id,'Paiement reçu','Votre paiement de ' || pay.amount || ' FCFA est confirmé.');
    END IF;
  END IF;
  IF (pay.status='PAID' OR p_status='PAID') AND pay.discount > 0 THEN
    SELECT * INTO ref FROM public.referrals WHERE referred_id=pay.user_id AND status='PENDING' FOR UPDATE;
    IF FOUND THEN
      PERFORM 1 FROM public.profiles WHERE id=ref.referrer_id FOR UPDATE;
      SELECT * INTO last_pay FROM public.payments WHERE user_id=ref.referrer_id AND status='PAID' AND product IN ('TPE','PME') AND business_id IS NOT NULL ORDER BY created_at DESC LIMIT 1;
      reward_business := last_pay.business_id;
      IF reward_business IS NULL THEN
        SELECT m.business_id INTO reward_business FROM public.memberships m JOIN public.businesses b ON b.id = m.business_id
          WHERE m.user_id=ref.referrer_id AND m.role='OWNER' ORDER BY b.created_at ASC LIMIT 1;
      END IF;
      reward_product := COALESCE(last_pay.product,'TPE');
      reward_date := GREATEST(now(),COALESCE(last_pay.created_at + interval '30 days',now()));
      INSERT INTO public.payments(user_id,business_id,product,amount,status,provider,transaction_id,created_at,paid_at)
        VALUES(ref.referrer_id,reward_business,reward_product,0,'PAID','REFERRAL','REF'||replace(ref.id::text,'-',''),reward_date,reward_date);
      UPDATE public.referrals SET status='REWARDED',rewarded_at=now() WHERE id=ref.id;
      INSERT INTO public.notifications(user_id,title,body) VALUES(ref.referrer_id,'Parrainage récompensé','30 jours d’abonnement ' || reward_product || ' vous sont offerts.');
    END IF;
  END IF;
  -- Partner commission: once per payment, on Sankofa One's own fees paid by a client the partner brought.
  IF (pay.status='PAID' OR p_status='PAID') AND pay.amount > 0 AND pay.product IN ('FORMALISATION','TPE','PME') AND COALESCE(pay.provider,'') <> 'REFERRAL' THEN
    SELECT r.referrer_id INTO partner FROM public.referrals r JOIN public.partner_applications a ON a.user_id = r.referrer_id
      WHERE r.referred_id = pay.user_id AND a.status = 'APPROVED' AND a.profession NOT IN ('administration','gude_pme','agence_pme','cepici');
    IF partner IS NOT NULL AND partner <> pay.user_id THEN
      SELECT rate_bp INTO rate FROM public.partner_commission_settings WHERE id = 1;
      IF COALESCE(rate,0) > 0 THEN
        commission := pay.amount * rate / 10000;
        INSERT INTO public.partner_commissions(partner_id, client_id, payment_id, business_id, product, base_amount, currency, rate_bp, amount)
          VALUES(partner, pay.user_id, pay.id, pay.business_id, pay.product, pay.amount, pay.currency, rate, commission)
          ON CONFLICT (payment_id) DO NOTHING;
        IF FOUND THEN
          INSERT INTO public.notifications(user_id,title,body) VALUES(partner,'Commission gagnée','Un client que tu as amené a payé ' || pay.amount || ' FCFA : ta commission est de ' || commission || ' FCFA.');
        END IF;
      END IF;
    END IF;
  END IF;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.finalize_sankofa_payment(text, text, integer, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_sankofa_payment(text, text, integer, text, jsonb) TO service_role;