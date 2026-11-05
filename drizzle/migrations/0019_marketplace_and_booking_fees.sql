CREATE TABLE public.partner_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_user_id uuid NOT NULL,
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  profession text NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 1500),
  price_fcfa integer NOT NULL CHECK (price_fcfa BETWEEN 1000 AND 100000000),
  delay_days integer NOT NULL CHECK (delay_days BETWEEN 1 AND 365),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX partner_services_country ON public.partner_services (country, active);
GRANT SELECT ON public.partner_services TO authenticated;
GRANT ALL ON public.partner_services TO service_role;
ALTER TABLE public.partner_services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Partners read own services" ON public.partner_services FOR SELECT TO authenticated USING (partner_user_id = auth.uid());

CREATE TABLE public.service_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.partner_services(id),
  partner_user_id uuid NOT NULL,
  ordered_by uuid NOT NULL,
  title text NOT NULL,
  price_fcfa integer NOT NULL CHECK (price_fcfa > 0),
  booking_fee_fcfa integer NOT NULL CHECK (booking_fee_fcfa > 0),
  note text CHECK (note IS NULL OR char_length(note) <= 1000),
  status text NOT NULL DEFAULT 'AWAITING_PAYMENT' CHECK (status IN ('AWAITING_PAYMENT','PAID','ACCEPTED','DELIVERED','CANCELLED')),
  booking_paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.service_orders TO authenticated;
GRANT ALL ON public.service_orders TO service_role;
ALTER TABLE public.service_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read business orders" ON public.service_orders FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = service_orders.business_id AND m.user_id = auth.uid()));
CREATE POLICY "Partner reads own orders" ON public.service_orders FOR SELECT TO authenticated USING (partner_user_id = auth.uid());

CREATE TABLE public.business_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  description text CHECK (description IS NULL OR char_length(description) <= 800),
  price_fcfa integer CHECK (price_fcfa IS NULL OR price_fcfa BETWEEN 0 AND 100000000),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.business_products TO authenticated;
GRANT ALL ON public.business_products TO service_role;
ALTER TABLE public.business_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read products" ON public.business_products FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = business_products.business_id AND m.user_id = auth.uid()));

ALTER TABLE public.expert_appointments ADD COLUMN booking_fee_fcfa integer CHECK (booking_fee_fcfa IS NULL OR booking_fee_fcfa > 0), ADD COLUMN booking_paid_at timestamptz;
ALTER TABLE public.payments ADD COLUMN target_id uuid;

-- Frais de réservation : 10 % des honoraires annoncés, montant lu en base, jamais fourni par le client.
CREATE OR REPLACE FUNCTION public.prepare_booking_payment(p_user uuid, p_kind text, p_target uuid, p_transaction text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE fee integer; bid uuid; result public.payments;
BEGIN
  IF p_kind = 'APPOINTMENT' THEN
    SELECT a.booking_fee_fcfa, a.business_id INTO fee, bid FROM public.expert_appointments a
      JOIN public.memberships m ON m.business_id = a.business_id AND m.user_id = p_user AND m.role = 'OWNER'
      WHERE a.id = p_target AND a.status = 'CONFIRMED' AND a.booking_paid_at IS NULL FOR UPDATE OF a;
  ELSIF p_kind = 'SERVICE' THEN
    SELECT o.booking_fee_fcfa, o.business_id INTO fee, bid FROM public.service_orders o
      JOIN public.memberships m ON m.business_id = o.business_id AND m.user_id = p_user AND m.role = 'OWNER'
      WHERE o.id = p_target AND o.status = 'AWAITING_PAYMENT' FOR UPDATE OF o;
  ELSE RAISE EXCEPTION 'invalid kind'; END IF;
  IF fee IS NULL OR fee <= 0 THEN RAISE EXCEPTION 'nothing to pay'; END IF;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, transaction_id, target_id)
    VALUES (p_user, bid, p_kind, fee, 0, p_transaction, p_target) RETURNING * INTO result;
  RETURN jsonb_build_object('amount', result.amount);
END; $$;
REVOKE ALL ON FUNCTION public.prepare_booking_payment(uuid,text,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_booking_payment(uuid,text,uuid,text) TO service_role;

CREATE OR REPLACE FUNCTION public.apply_booking_payment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'PAID' AND OLD.status <> 'PAID' AND NEW.target_id IS NOT NULL THEN
    IF NEW.product = 'APPOINTMENT' THEN
      UPDATE public.expert_appointments SET booking_paid_at = now(), updated_at = now() WHERE id = NEW.target_id;
    ELSIF NEW.product = 'SERVICE' THEN
      UPDATE public.service_orders SET status = 'PAID', booking_paid_at = now(), updated_at = now() WHERE id = NEW.target_id AND status = 'AWAITING_PAYMENT';
      INSERT INTO public.notifications(user_id, business_id, title, body)
        SELECT partner_user_id, business_id, 'Nouvelle commande payée', 'Une commande « ' || title || ' » attend ton acceptation.' FROM public.service_orders WHERE id = NEW.target_id;
    END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.apply_booking_payment() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER payments_apply_booking AFTER UPDATE OF status ON public.payments FOR EACH ROW EXECUTE FUNCTION public.apply_booking_payment();