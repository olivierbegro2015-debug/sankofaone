CREATE OR REPLACE FUNCTION public.prepare_sankofa_payment(p_user uuid, p_product text, p_transaction text, p_business uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE base_amount integer; payable_amount integer; can_discount boolean; youth_ok boolean; youth_pct integer := 0; source text; result public.payments;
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
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, discount_source, transaction_id)
    VALUES(p_user, p_business, p_product, payable_amount, base_amount-payable_amount, source, p_transaction) RETURNING * INTO result;
  RETURN jsonb_build_object('id', result.id, 'amount', result.amount, 'discount', result.discount, 'discountSource', result.discount_source);
END; $function$;
REVOKE ALL ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) TO service_role;