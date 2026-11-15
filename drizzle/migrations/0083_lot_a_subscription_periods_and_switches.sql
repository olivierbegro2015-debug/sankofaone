-- Lot A (audit F13–F22, 15 nov. 2026). Additif. NB : la fonction ci-dessous a été remplacée par 0084 (version 0072 + paid_at) ;
-- paid_at, feature_switches et feature_switch_events peuvent rester en place sans effet.
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS paid_at timestamptz;
UPDATE public.payments SET paid_at = CASE WHEN provider = 'REFERRAL' THEN created_at ELSE updated_at END WHERE status = 'PAID' AND paid_at IS NULL;

CREATE OR REPLACE FUNCTION public.finalize_sankofa_payment(p_transaction text, p_status text, p_amount integer, p_currency text, p_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pay public.payments; ref public.referrals; last_pay public.payments; reward_date timestamptz; reward_product text; reward_business uuid;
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
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.finalize_sankofa_payment(text, text, integer, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_sankofa_payment(text, text, integer, text, jsonb) TO service_role;

CREATE TABLE IF NOT EXISTS public.feature_switches (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_]{3,60}$'),
  enabled boolean NOT NULL,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.feature_switches TO service_role;
ALTER TABLE public.feature_switches ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.feature_switch_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL,
  enabled boolean NOT NULL,
  note text NOT NULL DEFAULT '',
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.feature_switch_events TO service_role;
ALTER TABLE public.feature_switch_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS feature_switch_events_key_created ON public.feature_switch_events(key, created_at DESC);

CREATE OR REPLACE FUNCTION public.feature_switch_events_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'feature switch events are append-only'; END; $$;
DROP TRIGGER IF EXISTS feature_switch_events_no_change ON public.feature_switch_events;
CREATE TRIGGER feature_switch_events_no_change BEFORE UPDATE OR DELETE ON public.feature_switch_events FOR EACH ROW EXECUTE FUNCTION public.feature_switch_events_immutable();