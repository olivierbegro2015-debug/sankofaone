-- 1. Direct database reads require the same second step as the business API.
CREATE OR REPLACE FUNCTION public.second_step_ok() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    (NOT EXISTS (SELECT 1 FROM public.sms_second_factors WHERE user_id = auth.uid() AND enabled)
     AND NOT EXISTS (SELECT 1 FROM public.auth_factors WHERE user_id = auth.uid() AND kind = 'whatsapp' AND status = 'active'))
    OR EXISTS (SELECT 1 FROM public.sms_verified_sessions WHERE user_id = auth.uid() AND session_id::text = (auth.jwt() ->> 'session_id'))
  )
$$;
REVOKE ALL ON FUNCTION public.second_step_ok() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.second_step_ok() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_member(_business uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.memberships WHERE business_id = _business AND user_id = auth.uid()) AND public.second_step_ok()
$$;

ALTER POLICY "Members read products" ON public.business_products USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = business_products.business_id AND m.user_id = auth.uid()) AND public.second_step_ok());
ALTER POLICY "Assigned partner reads appointment" ON public.expert_appointments USING (partner_user_id = auth.uid() AND public.second_step_ok());
ALTER POLICY "Members read business appointments" ON public.expert_appointments USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = expert_appointments.business_id AND m.user_id = auth.uid()) AND public.second_step_ok());
ALTER POLICY "Members read business orders" ON public.service_orders USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = service_orders.business_id AND m.user_id = auth.uid()) AND public.second_step_ok());
ALTER POLICY "Partner reads own orders" ON public.service_orders USING (partner_user_id = auth.uid() AND public.second_step_ok());
ALTER POLICY "own payments read" ON public.payments USING (user_id = auth.uid() AND public.second_step_ok());
ALTER POLICY "own notifications read" ON public.notifications USING (user_id = auth.uid() AND public.second_step_ok());
ALTER POLICY "own notifications update" ON public.notifications USING (user_id = auth.uid() AND public.second_step_ok());
ALTER POLICY "own profile read" ON public.profiles USING (id = auth.uid() AND public.second_step_ok());
ALTER POLICY "own profile update" ON public.profiles USING (id = auth.uid() AND public.second_step_ok());
ALTER POLICY "Owners read their linked WhatsApp contact" ON public.whatsapp_contacts USING (user_id = auth.uid() AND public.second_step_ok());
ALTER POLICY "Admins read WhatsApp contacts" ON public.whatsapp_contacts USING (public.has_role(auth.uid(), 'admin') AND public.second_step_ok());
ALTER POLICY "Admins read the WhatsApp technical log" ON public.whatsapp_events USING (public.has_role(auth.uid(), 'admin') AND public.second_step_ok());
ALTER POLICY "Partners read own application" ON public.partner_applications USING (user_id = auth.uid() AND public.second_step_ok());
ALTER POLICY "Admins read applications" ON public.partner_applications USING (public.has_role(auth.uid(), 'admin') AND public.second_step_ok());
ALTER POLICY "Partners read own services" ON public.partner_services USING (partner_user_id = auth.uid() AND public.second_step_ok());
ALTER POLICY "Users see their own referrals" ON public.referrals USING ((auth.uid() = referrer_id OR auth.uid() = referred_id) AND public.second_step_ok());
ALTER POLICY "staff read newsletter" ON public.newsletter_subscribers USING (public.has_role(auth.uid(), 'admin') AND public.second_step_ok());
ALTER POLICY "Admins read funnel events" ON public.funnel_events USING (public.has_role(auth.uid(), 'admin') AND public.second_step_ok());

-- 2. SMS codes are bound to the session that requested them and consumed atomically.
ALTER TABLE public.sms_codes ADD COLUMN IF NOT EXISTS session_id uuid;
CREATE OR REPLACE FUNCTION public.consume_sms_code(_id uuid, _user uuid, _purpose text, _session uuid, _hash text, _max integer)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.sms_codes%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.sms_codes WHERE id = _id AND user_id = _user AND purpose = _purpose FOR UPDATE;
  IF NOT FOUND OR r.consumed_at IS NOT NULL OR r.expires_at < now() THEN RETURN 'expired'; END IF;
  IF r.session_id IS NULL OR r.session_id <> _session THEN RETURN 'session'; END IF;
  IF r.attempts >= _max THEN UPDATE public.sms_codes SET consumed_at = now() WHERE id = r.id; RETURN 'locked'; END IF;
  IF r.code_hash <> _hash THEN
    UPDATE public.sms_codes SET attempts = r.attempts + 1, consumed_at = CASE WHEN r.attempts + 1 >= _max THEN now() ELSE NULL END WHERE id = r.id;
    RETURN CASE WHEN r.attempts + 1 >= _max THEN 'locked' ELSE 'wrong' END;
  END IF;
  UPDATE public.sms_codes SET consumed_at = now() WHERE id = r.id;
  RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION public.consume_sms_code(uuid, uuid, text, uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_sms_code(uuid, uuid, text, uuid, text, integer) TO service_role;

-- 3. Daily AI usage budgets (per account or global), reserved atomically before any paid call.
CREATE TABLE public.ai_usage (
  subject text NOT NULL CHECK (char_length(subject) <= 80),
  feature text NOT NULL CHECK (feature ~ '^[a-z_]{2,30}$'),
  day date NOT NULL DEFAULT current_date,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (subject, feature, day)
);
GRANT ALL ON public.ai_usage TO service_role;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reserve_ai_usage(_subject text, _feature text, _limit integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ok boolean;
BEGIN
  INSERT INTO public.ai_usage AS u (subject, feature, day, count) VALUES (_subject, _feature, current_date, 1)
  ON CONFLICT (subject, feature, day) DO UPDATE SET count = u.count + 1 WHERE u.count < _limit
  RETURNING true INTO ok;
  RETURN COALESCE(ok, false);
END $$;
REVOKE ALL ON FUNCTION public.reserve_ai_usage(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_usage(text, text, integer) TO service_role;

-- 4. Shared translation cache (server-fixed country texts only).
CREATE TABLE public.translation_cache (
  cache_key text PRIMARY KEY CHECK (char_length(cache_key) <= 100),
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.translation_cache TO service_role;
ALTER TABLE public.translation_cache ENABLE ROW LEVEL SECURITY;

-- 5. Anonymous funnel events: no account milestone without a signed-in user, and a global hourly ceiling.
CREATE INDEX IF NOT EXISTS funnel_events_created_idx ON public.funnel_events (created_at);
CREATE OR REPLACE FUNCTION public.record_funnel_event(_correlation_id uuid, _event text, _channel text DEFAULT 'web', _country text DEFAULT NULL, _intent text DEFAULT NULL, _ruleset_version text DEFAULT NULL, _is_test boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _event NOT IN ('landing_viewed','intent_selected','diagnostic_started','diagnostic_completed','quote_viewed','one_id_created') THEN
    RAISE EXCEPTION 'event not allowed';
  END IF;
  IF _event = 'one_id_created' AND auth.uid() IS NULL THEN RETURN; END IF;
  IF (SELECT count(*) FROM public.funnel_events WHERE created_at > now() - interval '1 hour') >= 20000 THEN RETURN; END IF;
  INSERT INTO public.funnel_events (correlation_id, event, channel, country, intent, ruleset_version, is_test)
  VALUES (_correlation_id, _event, COALESCE(_channel, 'web'), _country, _intent, _ruleset_version, COALESCE(_is_test, false))
  ON CONFLICT (correlation_id, event) DO NOTHING;
END; $$;