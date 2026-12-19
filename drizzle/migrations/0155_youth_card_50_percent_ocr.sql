ALTER TABLE public.youth_card_links ADD COLUMN IF NOT EXISTS card_image_path text CHECK (char_length(card_image_path) <= 200);
ALTER TABLE public.youth_card_links ADD COLUMN IF NOT EXISTS card_image_mime text CHECK (card_image_mime IN ('image/jpeg','image/png'));
ALTER TABLE public.youth_card_links ADD COLUMN IF NOT EXISTS ocr_checked_at timestamptz;
ALTER TABLE public.youth_card_links ADD COLUMN IF NOT EXISTS auto_verified boolean NOT NULL DEFAULT false;
ALTER TABLE public.youth_card_links ADD COLUMN IF NOT EXISTS recheck text CHECK (recheck IN ('PENDING','DONE'));
ALTER TABLE public.youth_card_links ADD COLUMN IF NOT EXISTS rechecked_by_name text CHECK (char_length(rechecked_by_name) <= 160);
ALTER TABLE public.youth_card_links ADD COLUMN IF NOT EXISTS rechecked_at timestamptz;
ALTER TABLE public.youth_card_links DROP CONSTRAINT IF EXISTS youth_card_links_provider_check;
ALTER TABLE public.youth_card_links ADD CONSTRAINT youth_card_links_provider_check CHECK (provider IN ('manual_business_pro','official_api','ocr_auto'));
COMMENT ON COLUMN public.youth_card_links.card_image_path IS 'Photo of the card in the private youth-cards bucket; read and written only through the engine.';
COMMENT ON COLUMN public.youth_card_links.recheck IS 'PENDING after an automatic acceptance (number typed = number read on the photo), DONE once staff or an operator re-checked it.';

-- 19 Dec. 2026 (owner decision): 50 % on every payable Sankofa product, at each payment, while the card is verified and valid.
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