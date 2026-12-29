-- Annual subscriptions earn the partner commission like monthly ones (owner approval, 29 Dec 2026).
CREATE OR REPLACE FUNCTION public.finalize_sankofa_payment(p_transaction text, p_status text, p_amount integer, p_currency text, p_payload jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE pay public.payments; ref public.referrals; last_pay public.payments; reward_date timestamptz; reward_product text; reward_business uuid;
  partner uuid; rate integer; commission integer;
BEGIN
  SELECT * INTO pay FROM public.payments WHERE transaction_id=p_transaction FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment missing'; END IF;
  IF p_status NOT IN ('PENDING','FAILED','PAID') THEN RAISE EXCEPTION 'invalid status'; END IF;
  IF pay.status IN ('CANCELLED','REFUND_DUE') OR (pay.status = 'FAILED' AND pay.discount_source = 'youth_card') THEN
    IF p_status = 'PAID' AND pay.status <> 'REFUND_DUE' THEN
      UPDATE public.payments SET status='REFUND_DUE', provider_payload=p_payload, updated_at=now() WHERE id=pay.id;
      INSERT INTO public.notifications(user_id,title,body) VALUES(pay.user_id,'Paiement reçu après annulation',
        'Ton paiement de ' || pay.amount || ' FCFA est arrivé après l’annulation de la demande. L’équipe Sankofa One te contacte pour le remboursement.');
    END IF;
    RETURN true;
  END IF;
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
    IF FOUND AND pay.discount_source = 'youth_card' THEN
      UPDATE public.referrals SET status='REWARDED',rewarded_at=now(),reward_kind='NONE' WHERE id=ref.id;
    ELSIF FOUND THEN
      PERFORM 1 FROM public.profiles WHERE id=ref.referrer_id FOR UPDATE;
      IF EXISTS (SELECT 1 FROM public.desk_agents d WHERE d.user_id=ref.referrer_id AND d.status='ACTIVE')
         OR EXISTS (SELECT 1 FROM public.partner_applications a WHERE a.user_id=ref.referrer_id AND a.profession IN ('administration','gude_pme','agence_pme','cepici') AND a.status <> 'REJECTED') THEN
        UPDATE public.referrals SET status='REWARDED',rewarded_at=now(),reward_kind='NONE' WHERE id=ref.id;
      ELSIF EXISTS (SELECT 1 FROM public.partner_applications a WHERE a.user_id=ref.referrer_id AND a.status='APPROVED') THEN
        UPDATE public.referrals SET status='REWARDED',rewarded_at=now(),reward_kind='COMMISSION_ONLY' WHERE id=ref.id;
      ELSE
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
      UPDATE public.referrals SET status='REWARDED',rewarded_at=now(),reward_kind='FREE_MONTH' WHERE id=ref.id;
      INSERT INTO public.notifications(user_id,title,body) VALUES(ref.referrer_id,'Parrainage récompensé','30 jours d’abonnement ' || reward_product || ' vous sont offerts.');
      END IF;
    END IF;
  END IF;
  IF (pay.status='PAID' OR p_status='PAID') AND pay.amount > 0 AND pay.product IN ('FORMALISATION','TPE','PME','TPE_AN','PME_AN','UPGRADE') AND COALESCE(pay.provider,'') <> 'REFERRAL'
     AND COALESCE(pay.discount_source,'') <> 'youth_card' THEN
    SELECT r.referrer_id INTO partner FROM public.referrals r JOIN public.partner_applications a ON a.user_id = r.referrer_id
      WHERE r.referred_id = pay.user_id AND a.status = 'APPROVED' AND a.profession NOT IN ('administration','gude_pme','agence_pme','cepici');
    IF partner IS NOT NULL AND partner <> pay.user_id THEN
      SELECT rate_bp INTO rate FROM public.partner_commission_settings WHERE id = 1;
      IF COALESCE(rate,0) > 0 THEN
        commission := (pay.amount - COALESCE(pay.vat_amount,0)) * rate / 10000;
        INSERT INTO public.partner_commissions(partner_id, client_id, payment_id, business_id, product, base_amount, currency, rate_bp, amount)
          VALUES(partner, pay.user_id, pay.id, pay.business_id, pay.product, pay.amount - COALESCE(pay.vat_amount,0), pay.currency, rate, commission)
          ON CONFLICT (payment_id) DO NOTHING;
        IF FOUND THEN
          INSERT INTO public.notifications(user_id,title,body) VALUES(partner,'Commission gagnée','Un client que tu as amené a payé ' || pay.amount || ' FCFA : ta commission est de ' || commission || ' FCFA.');
        END IF;
      END IF;
    END IF;
  END IF;
  RETURN true;
END; $function$;
