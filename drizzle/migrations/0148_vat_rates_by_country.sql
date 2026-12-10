CREATE TABLE public.vat_rates (
  country text PRIMARY KEY CHECK (country ~ '^[A-Z]{2}$'),
  rate_bp integer NOT NULL DEFAULT 0 CHECK (rate_bp BETWEEN 0 AND 5000),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.vat_rates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.vat_rates FROM anon, authenticated;
GRANT ALL ON public.vat_rates TO service_role;

ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS vat_amount integer NOT NULL DEFAULT 0 CHECK (vat_amount >= 0);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS vat_rate_bp integer NOT NULL DEFAULT 0 CHECK (vat_rate_bp BETWEEN 0 AND 5000);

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
        WHEN 'SARL' THEN 35000 WHEN 'SARLU' THEN 35000 WHEN 'SAS' THEN 50000 WHEN 'SASU' THEN 50000
        WHEN 'GIE' THEN 40000 WHEN 'SCOOPS' THEN 50000 WHEN 'COOP-CA' THEN 50000 WHEN 'SA' THEN 150000 WHEN 'SUCCURSALE' THEN 100000 WHEN 'BUREAU_REP' THEN 150000 WHEN 'FILIALE_ETR' THEN 150000
        ELSE 20000 END FROM public.businesses b WHERE b.id = p_business)
    WHEN 'TPE' THEN 5000 WHEN 'PME' THEN 15000 WHEN 'TPE_AN' THEN 50000 WHEN 'PME_AN' THEN 150000 WHEN 'MODIFICATION' THEN 20000 ELSE NULL END;
  IF base_amount IS NULL THEN RAISE EXCEPTION 'invalid product'; END IF;
  IF p_business IS NULL OR NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = p_business AND role = 'OWNER') THEN
    RAISE EXCEPTION 'business not owned';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile missing'; END IF;
  PERFORM public.cancel_stale_youth_payments(p_user);
  youth_ok := EXISTS(SELECT 1 FROM public.feature_switches WHERE key = 'youth_card_discounts' AND enabled)
    AND EXISTS(SELECT 1 FROM public.youth_card_links WHERE user_id = p_user AND status = 'verified' AND (valid_until IS NULL OR valid_until >= current_date))
    AND EXISTS(SELECT 1 FROM public.businesses WHERE id = p_business AND country = 'CI');
  IF youth_ok AND p_product = 'FORMALISATION'
     AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id = p_user AND product = 'FORMALISATION' AND discount_source = 'youth_card' AND (status = 'PAID' OR (status = 'PENDING' AND created_at > now() - interval '1 hour'))) THEN
    youth_pct := 25;
  ELSIF youth_ok AND p_product IN ('TPE','PME')
     AND (SELECT count(*) FROM public.payments WHERE user_id = p_user AND product IN ('TPE','PME') AND discount_source = 'youth_card' AND status = 'PAID') < 3
     AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id = p_user AND product IN ('TPE','PME') AND discount_source = 'youth_card' AND status = 'PENDING' AND created_at > now() - interval '1 hour') THEN
    youth_pct := 20;
  END IF;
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

CREATE OR REPLACE FUNCTION public.prepare_subscription_upgrade(p_user uuid, p_business uuid, p_transaction text, p_amount integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE result public.payments; vat_bp integer := 0; vat integer := 0;
BEGIN
  IF p_amount IS NULL OR p_amount < 1 OR p_amount > 10000 THEN RAISE EXCEPTION 'invalid upgrade amount'; END IF;
  IF p_business IS NULL OR NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = p_business AND role = 'OWNER') THEN
    RAISE EXCEPTION 'business not owned';
  END IF;
  SELECT coalesce((SELECT v.rate_bp FROM public.vat_rates v JOIN public.businesses b ON b.country = v.country WHERE b.id = p_business), 0) INTO vat_bp;
  vat := round(p_amount::numeric * vat_bp / 10000)::integer;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, transaction_id, vat_amount, vat_rate_bp)
    VALUES (p_user, p_business, 'UPGRADE', p_amount + vat, 0, p_transaction, vat, vat_bp) RETURNING * INTO result;
  RETURN jsonb_build_object('id', result.id, 'amount', result.amount, 'discount', 0, 'vat', result.vat_amount, 'vatRateBp', result.vat_rate_bp);
END; $$;
REVOKE ALL ON FUNCTION public.prepare_subscription_upgrade(uuid, uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_subscription_upgrade(uuid, uuid, text, integer) TO service_role;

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
  IF (pay.status='PAID' OR p_status='PAID') AND pay.amount > 0 AND pay.product IN ('FORMALISATION','TPE','PME','UPGRADE') AND COALESCE(pay.provider,'') <> 'REFERRAL'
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