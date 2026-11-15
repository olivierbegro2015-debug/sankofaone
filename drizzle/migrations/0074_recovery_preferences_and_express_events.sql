CREATE TABLE public.recovery_preferences (
  user_id uuid PRIMARY KEY,
  reminders_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.recovery_preferences TO authenticated;
GRANT ALL ON public.recovery_preferences TO service_role;
ALTER TABLE public.recovery_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own recovery preference" ON public.recovery_preferences FOR SELECT TO authenticated USING (auth.uid() = user_id);

ALTER TABLE public.funnel_events DROP CONSTRAINT IF EXISTS funnel_events_event_check;
ALTER TABLE public.funnel_events ADD CONSTRAINT funnel_events_event_check CHECK (event IN (
  'landing_viewed','intent_selected','diagnostic_started','diagnostic_completed','quote_viewed','one_id_created',
  'dossier_created','dossier_completed','payment_confirmed','dossier_submitted','official_proof_verified',
  'subscription_activated','retention_30d','retention_90d',
  'ux_first_value_viewed','ux_draft_resumed','ux_precheck_completed','ux_offer_viewed','ux_existing_demo_viewed','ux_support_requested',
  'ux_express_step_1','ux_express_step_2','ux_express_step_3','ux_express_step_4','ux_express_save_failed','ux_express_submit_blocked'));

CREATE OR REPLACE FUNCTION public.record_funnel_event(_correlation_id uuid, _event text, _channel text DEFAULT 'web', _country text DEFAULT NULL, _intent text DEFAULT NULL, _ruleset_version text DEFAULT NULL, _is_test boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _event NOT IN ('landing_viewed','intent_selected','diagnostic_started','diagnostic_completed','quote_viewed','one_id_created',
    'ux_first_value_viewed','ux_draft_resumed','ux_precheck_completed','ux_offer_viewed','ux_existing_demo_viewed','ux_support_requested',
    'ux_express_step_1','ux_express_step_2','ux_express_step_3','ux_express_step_4','ux_express_save_failed','ux_express_submit_blocked') THEN
    RAISE EXCEPTION 'event not allowed';
  END IF;
  -- Account-side events need a signed-in user; anonymous visitors can only record public journey steps.
  IF (_event IN ('one_id_created','ux_draft_resumed','ux_precheck_completed','ux_offer_viewed') OR _event LIKE 'ux_express_%') AND auth.uid() IS NULL THEN RETURN; END IF;
  IF (SELECT count(*) FROM public.funnel_events WHERE created_at > now() - interval '1 hour') >= 20000 THEN RETURN; END IF;
  INSERT INTO public.funnel_events (correlation_id, event, channel, country, intent, ruleset_version, is_test)
  VALUES (_correlation_id, _event, COALESCE(_channel, 'web'), _country, _intent, _ruleset_version, COALESCE(_is_test, false))
  ON CONFLICT (correlation_id, event) DO NOTHING;
END; $$;
REVOKE ALL ON FUNCTION public.record_funnel_event(uuid, text, text, text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_funnel_event(uuid, text, text, text, text, text, boolean) TO anon, authenticated;