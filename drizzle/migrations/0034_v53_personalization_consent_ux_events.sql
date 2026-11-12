-- V5.3 (additive): « personalization » consent for SANKOFA ADAPT and PII-free UX events.
-- Rollback: restore the previous CHECK lists and function bodies from 0030/0031; no data is removed.
ALTER TABLE public.user_consents DROP CONSTRAINT IF EXISTS user_consents_purpose_check;
ALTER TABLE public.user_consents ADD CONSTRAINT user_consents_purpose_check
  CHECK (purpose IN ('marketing_email', 'whatsapp_updates', 'ai_history', 'product_research', 'personalization'));

CREATE OR REPLACE FUNCTION public.apply_user_consent(_user uuid, _purpose text, _granted boolean, _version text, _email text, _source text DEFAULT 'app')
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF _purpose NOT IN ('marketing_email', 'whatsapp_updates', 'product_research', 'personalization') THEN RETURN 'invalid'; END IF;
  IF _version IS NULL OR char_length(_version) > 40 OR char_length(coalesce(_source, '')) > 40 THEN RETURN 'invalid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_user::text || ':' || _purpose));
  IF _purpose = 'marketing_email' THEN
    IF coalesce(_email, '') = '' THEN RETURN 'no_email'; END IF;
    IF _granted THEN
      INSERT INTO public.newsletter_subscribers (email, consent_at) VALUES (lower(_email), now())
      ON CONFLICT (email) DO UPDATE SET consent_at = excluded.consent_at;
    ELSE
      DELETE FROM public.newsletter_subscribers WHERE email = lower(_email);
    END IF;
  ELSIF _purpose = 'whatsapp_updates' THEN
    UPDATE public.whatsapp_contacts SET opted_out_at = CASE WHEN _granted THEN NULL ELSE now() END, updated_at = now() WHERE user_id = _user;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 0 THEN RETURN 'no_whatsapp'; END IF;
  END IF;
  INSERT INTO public.user_consents (user_id, purpose, granted, policy_version, updated_at) VALUES (_user, _purpose, _granted, _version, now())
  ON CONFLICT (user_id, purpose) DO UPDATE SET granted = excluded.granted, policy_version = excluded.policy_version, updated_at = excluded.updated_at;
  INSERT INTO public.consent_events (user_id, purpose, granted, policy_version, source) VALUES (_user, _purpose, _granted, _version, coalesce(_source, 'app'));
  RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION public.apply_user_consent(uuid, text, boolean, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_user_consent(uuid, text, boolean, text, text, text) TO service_role;

ALTER TABLE public.funnel_events DROP CONSTRAINT IF EXISTS funnel_events_event_check;
ALTER TABLE public.funnel_events ADD CONSTRAINT funnel_events_event_check CHECK (event IN (
  'landing_viewed','intent_selected','diagnostic_started','diagnostic_completed','quote_viewed','one_id_created',
  'dossier_created','dossier_completed','payment_confirmed','dossier_submitted','official_proof_verified',
  'subscription_activated','retention_30d','retention_90d',
  'ux_first_value_viewed','ux_draft_resumed','ux_precheck_completed','ux_offer_viewed','ux_existing_demo_viewed','ux_support_requested'));

CREATE OR REPLACE FUNCTION public.record_funnel_event(_correlation_id uuid, _event text, _channel text DEFAULT 'web', _country text DEFAULT NULL, _intent text DEFAULT NULL, _ruleset_version text DEFAULT NULL, _is_test boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _event NOT IN ('landing_viewed','intent_selected','diagnostic_started','diagnostic_completed','quote_viewed','one_id_created',
    'ux_first_value_viewed','ux_draft_resumed','ux_precheck_completed','ux_offer_viewed','ux_existing_demo_viewed','ux_support_requested') THEN
    RAISE EXCEPTION 'event not allowed';
  END IF;
  -- Account-side events need a signed-in user; anonymous visitors can only record public journey steps.
  IF _event IN ('one_id_created','ux_draft_resumed','ux_precheck_completed','ux_offer_viewed') AND auth.uid() IS NULL THEN RETURN; END IF;
  IF (SELECT count(*) FROM public.funnel_events WHERE created_at > now() - interval '1 hour') >= 20000 THEN RETURN; END IF;
  INSERT INTO public.funnel_events (correlation_id, event, channel, country, intent, ruleset_version, is_test)
  VALUES (_correlation_id, _event, COALESCE(_channel, 'web'), _country, _intent, _ruleset_version, COALESCE(_is_test, false))
  ON CONFLICT (correlation_id, event) DO NOTHING;
END; $$;
REVOKE ALL ON FUNCTION public.record_funnel_event(uuid, text, text, text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_funnel_event(uuid, text, text, text, text, text, boolean) TO anon, authenticated;
