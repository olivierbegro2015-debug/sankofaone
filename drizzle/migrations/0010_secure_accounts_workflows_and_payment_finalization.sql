REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (name, phone) ON public.profiles TO authenticated;
ALTER TABLE public.records ADD COLUMN revision integer NOT NULL DEFAULT 0;
ALTER TABLE public.payments DROP CONSTRAINT payments_amount_check;
ALTER TABLE public.payments ADD CONSTRAINT payments_amount_check CHECK (amount > 0 OR (amount = 0 AND provider = 'REFERRAL'));

CREATE OR REPLACE FUNCTION public.advance_record_revision() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.revision := OLD.revision + 1; RETURN NEW; END; $$;
CREATE TRIGGER records_revision BEFORE UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION public.advance_record_revision();

CREATE OR REPLACE FUNCTION public.serialize_audit_chain() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM 1 FROM public.businesses WHERE id = NEW.business_id FOR UPDATE;
  SELECT hash INTO NEW.previous_hash FROM public.audit WHERE business_id = NEW.business_id ORDER BY seq DESC LIMIT 1;
  NEW.previous_hash := COALESCE(NEW.previous_hash, 'GENESIS');
  NEW.hash := encode(sha256(convert_to(jsonb_build_object('id', NEW.id, 'businessId', NEW.business_id, 'actor', NEW.actor, 'action', NEW.action, 'targetId', NEW.target_id, 'createdAt', NEW.created_at, 'previousHash', NEW.previous_hash)::text, 'UTF8')), 'hex');
  RETURN NEW;
END; $$;
CREATE TRIGGER audit_chain_serial BEFORE INSERT ON public.audit FOR EACH ROW EXECUTE FUNCTION public.serialize_audit_chain();

CREATE OR REPLACE FUNCTION public.record_mutation_evidence() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE bid uuid;
BEGIN
  bid := CASE WHEN TG_TABLE_NAME = 'businesses' THEN NEW.id ELSE NEW.business_id END;
  INSERT INTO public.audit(business_id, actor, action, target_id, previous_hash, hash)
  VALUES(bid, COALESCE(auth.uid()::text, 'Sankofa One'), TG_TABLE_NAME || '_' || TG_OP || '_COMMITTED', NEW.id::text, 'GENESIS', 'PENDING');
  RETURN NEW;
END; $$;
CREATE TRIGGER businesses_mutation_evidence AFTER INSERT OR UPDATE ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.record_mutation_evidence();
CREATE TRIGGER records_mutation_evidence AFTER INSERT OR UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION public.record_mutation_evidence();
CREATE TRIGGER journal_mutation_evidence AFTER INSERT OR UPDATE ON public.journal FOR EACH ROW EXECUTE FUNCTION public.record_mutation_evidence();
CREATE TRIGGER documents_mutation_evidence AFTER INSERT ON public.documents FOR EACH ROW EXECUTE FUNCTION public.record_mutation_evidence();

CREATE OR REPLACE FUNCTION public.prepare_sankofa_payment(p_user uuid, p_product text, p_transaction text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE base_amount integer; payable_amount integer; can_discount boolean; result public.payments;
BEGIN
  base_amount := CASE p_product WHEN 'FORMALISATION' THEN 20000 WHEN 'TPE' THEN 5000 WHEN 'PME' THEN 15000 ELSE NULL END;
  IF base_amount IS NULL THEN RAISE EXCEPTION 'invalid product'; END IF;
  PERFORM 1 FROM public.profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile missing'; END IF;
  can_discount := EXISTS(SELECT 1 FROM public.referrals WHERE referred_id=p_user AND status='PENDING')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND status='PAID')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND discount > 0 AND status IN ('PENDING','PAID'));
  payable_amount := CASE WHEN can_discount THEN base_amount * 9 / 10 ELSE base_amount END;
  INSERT INTO public.payments(user_id, product, amount, discount, transaction_id)
    VALUES(p_user, p_product, payable_amount, base_amount-payable_amount, p_transaction) RETURNING * INTO result;
  RETURN jsonb_build_object('id', result.id, 'amount', result.amount, 'discount', result.discount);
END; $$;

CREATE OR REPLACE FUNCTION public.finalize_sankofa_payment(p_transaction text, p_status text, p_amount integer, p_currency text, p_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pay public.payments; ref public.referrals; last_pay public.payments; reward_date timestamptz; reward_product text;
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
      SELECT * INTO last_pay FROM public.payments WHERE user_id=ref.referrer_id AND status='PAID' AND product IN ('TPE','PME') ORDER BY created_at DESC LIMIT 1;
      reward_product := COALESCE(last_pay.product,'TPE');
      reward_date := GREATEST(now(),COALESCE(last_pay.created_at + interval '30 days',now()));
      INSERT INTO public.payments(user_id,product,amount,status,provider,transaction_id,created_at)
        VALUES(ref.referrer_id,reward_product,0,'PAID','REFERRAL','REF'||replace(ref.id::text,'-',''),reward_date);
      UPDATE public.referrals SET status='REWARDED',rewarded_at=now() WHERE id=ref.id;
      INSERT INTO public.notifications(user_id,title,body) VALUES(ref.referrer_id,'Parrainage récompensé','30 jours d’abonnement ' || reward_product || ' vous sont offerts.');
    END IF;
  END IF;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.prepare_sankofa_payment(uuid,text,text), public.finalize_sankofa_payment(text,text,integer,text,jsonb), public.record_mutation_evidence(), public.serialize_audit_chain(), public.advance_record_revision() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_sankofa_payment(uuid,text,text), public.finalize_sankofa_payment(text,text,integer,text,jsonb) TO service_role;