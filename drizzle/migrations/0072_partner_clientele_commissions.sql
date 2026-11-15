-- Partner clientele: attribution source, commission rate, commissions, partner hand-over links.
-- Rollback: re-create finalize_sankofa_payment from 0069; the new tables and column are additive and can stay unused.
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'LINK';
ALTER TABLE public.referrals ADD CONSTRAINT referrals_source_check CHECK (source IN ('LINK','CREATED','BATCH'));

CREATE TABLE public.partner_commission_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  rate_bp integer NOT NULL DEFAULT 0 CHECK (rate_bp BETWEEN 0 AND 5000),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.partner_commission_settings TO service_role;
ALTER TABLE public.partner_commission_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.partner_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  client_id uuid NOT NULL,
  payment_id uuid NOT NULL UNIQUE,
  business_id uuid,
  product text NOT NULL,
  base_amount integer NOT NULL CHECK (base_amount > 0),
  currency text NOT NULL DEFAULT 'XOF',
  rate_bp integer NOT NULL CHECK (rate_bp BETWEEN 1 AND 5000),
  amount integer NOT NULL CHECK (amount >= 0),
  status text NOT NULL DEFAULT 'DUE' CHECK (status IN ('DUE','PAID')),
  paid_reference text,
  paid_at timestamptz,
  paid_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX partner_commissions_partner_idx ON public.partner_commissions(partner_id, created_at DESC);
CREATE INDEX partner_commissions_status_idx ON public.partner_commissions(status, created_at DESC);
GRANT ALL ON public.partner_commissions TO service_role;
ALTER TABLE public.partner_commissions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.partner_handovers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL UNIQUE,
  partner_user_id uuid NOT NULL,
  token_hash text UNIQUE,
  expires_at timestamptz NOT NULL,
  claimed_by uuid,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.partner_handovers TO service_role;
ALTER TABLE public.partner_handovers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.finalize_sankofa_payment(p_transaction text, p_status text, p_amount integer, p_currency text, p_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pay public.payments; ref public.referrals; last_pay public.payments; reward_date timestamptz; reward_product text; reward_business uuid;
  partner uuid; rate integer; commission integer;
BEGIN
  SELECT * INTO pay FROM public.payments WHERE transaction_id=p_transaction FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment missing'; END IF;
  IF p_status NOT IN ('PENDING','FAILED','PAID') THEN RAISE EXCEPTION 'invalid status'; END IF;
  IF pay.status <> 'PAID' THEN
    IF p_status='PAID' AND (p_amount <> pay.amount OR p_currency <> pay.currency) THEN RAISE EXCEPTION 'payment mismatch'; END IF;
    UPDATE public.payments SET status=p_status, provider_payload=p_payload, updated_at=now() WHERE id=pay.id;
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
      INSERT INTO public.payments(user_id,business_id,product,amount,status,provider,transaction_id,created_at)
        VALUES(ref.referrer_id,reward_business,reward_product,0,'PAID','REFERRAL','REF'||replace(ref.id::text,'-',''),reward_date);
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