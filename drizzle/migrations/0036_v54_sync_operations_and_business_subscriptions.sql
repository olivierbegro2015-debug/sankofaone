-- V5.4 : idempotence serveur des synchronisations hors ligne (service uniquement).
CREATE TABLE IF NOT EXISTS public.sync_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  business_id uuid NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  intent text NOT NULL,
  base_revision integer NOT NULL,
  result_revision integer,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','DONE','CONFLICT','REJECTED')),
  request_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT ALL ON public.sync_operations TO service_role;
ALTER TABLE public.sync_operations ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS sync_operations_user_created ON public.sync_operations(user_id, created_at);

-- Abonnements rattachés à une entreprise précise (le paiement de A n'ouvre rien pour B).
CREATE OR REPLACE FUNCTION public.prepare_sankofa_payment(p_user uuid, p_product text, p_transaction text, p_business uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE base_amount integer; payable_amount integer; can_discount boolean; result public.payments;
BEGIN
  base_amount := CASE p_product WHEN 'FORMALISATION' THEN 20000 WHEN 'TPE' THEN 5000 WHEN 'PME' THEN 15000 ELSE NULL END;
  IF base_amount IS NULL THEN RAISE EXCEPTION 'invalid product'; END IF;
  IF p_business IS NULL OR NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = p_business AND role = 'OWNER') THEN
    RAISE EXCEPTION 'business not owned';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile missing'; END IF;
  can_discount := EXISTS(SELECT 1 FROM public.referrals WHERE referred_id=p_user AND status='PENDING')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND status='PAID')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND discount > 0 AND status IN ('PENDING','PAID'));
  payable_amount := CASE WHEN can_discount THEN base_amount * 9 / 10 ELSE base_amount END;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, transaction_id)
    VALUES(p_user, p_business, p_product, payable_amount, base_amount-payable_amount, p_transaction) RETURNING * INTO result;
  RETURN jsonb_build_object('id', result.id, 'amount', result.amount, 'discount', result.discount);
END; $$;
REVOKE ALL ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) TO service_role;