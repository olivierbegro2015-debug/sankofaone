-- Omnicanal lot 3 : parrainage élargi (choix d'Olivier, 18 nov. 2026).
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS reward_kind text;
ALTER TABLE public.referrals ADD CONSTRAINT referrals_reward_kind_check CHECK (reward_kind IS NULL OR reward_kind IN ('FREE_MONTH','COMMISSION_ONLY','NONE'));
UPDATE public.referrals SET reward_kind='FREE_MONTH' WHERE status='REWARDED' AND reward_kind IS NULL;
COMMENT ON COLUMN public.referrals.reward_kind IS 'FREE_MONTH = mois offert au parrain ; COMMISSION_ONLY = partenaire validé (commission seule) ; NONE = guichet public, aucun avantage';

-- Les agents des guichets et les institutions publiques ne parrainent pas.
CREATE OR REPLACE FUNCTION public.referrals_referrer_allowed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.desk_agents d WHERE d.user_id = NEW.referrer_id AND d.status = 'ACTIVE')
     OR EXISTS (SELECT 1 FROM public.partner_applications a WHERE a.user_id = NEW.referrer_id AND a.profession IN ('administration','gude_pme','agence_pme','cepici') AND a.status <> 'REJECTED') THEN
    RAISE EXCEPTION 'referrer not allowed: public desk' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.referrals_referrer_allowed() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS referrals_referrer_allowed ON public.referrals;
CREATE TRIGGER referrals_referrer_allowed BEFORE INSERT ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.referrals_referrer_allowed();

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
      -- Lot 3 (Olivier, 18 nov. 2026) : un partenaire validé touche seulement sa commission, jamais le mois offert ;
      -- un agent de guichet ou une institution publique ne reçoit aucun avantage.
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
  IF (pay.status='PAID' OR p_status='PAID') AND pay.amount > 0 AND pay.product IN ('FORMALISATION','TPE','PME','UPGRADE') AND COALESCE(pay.provider,'') <> 'REFERRAL' THEN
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