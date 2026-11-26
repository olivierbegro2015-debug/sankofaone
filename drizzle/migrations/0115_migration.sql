CREATE TABLE public.funnel_rate_buckets (
  subject text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  PRIMARY KEY (subject, window_start)
);
GRANT ALL ON public.funnel_rate_buckets TO service_role;
ALTER TABLE public.funnel_rate_buckets ENABLE ROW LEVEL SECURITY;

-- Anonymous journey events: only via the server, with a per-origin (hashed IP) hourly cap.
CREATE OR REPLACE FUNCTION public.record_public_funnel_event(_subject text, _correlation_id uuid, _event text, _channel text DEFAULT 'web', _country text DEFAULT NULL, _intent text DEFAULT NULL, _ruleset_version text DEFAULT NULL, _is_test boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w timestamptz := date_trunc('hour', now()); n integer;
BEGIN
  IF _subject IS NULL OR length(_subject) < 8 THEN RAISE EXCEPTION 'subject required'; END IF;
  IF _event NOT IN ('landing_viewed','intent_selected','diagnostic_started','diagnostic_completed','quote_viewed','ux_first_value_viewed','ux_existing_demo_viewed','ux_support_requested') THEN
    RETURN false;
  END IF;
  INSERT INTO public.funnel_rate_buckets (subject, window_start, hits) VALUES (_subject, w, 1)
  ON CONFLICT (subject, window_start) DO UPDATE SET hits = funnel_rate_buckets.hits + 1 RETURNING hits INTO n;
  IF n > 60 THEN RETURN false; END IF;
  DELETE FROM public.funnel_rate_buckets WHERE window_start < now() - interval '1 day';
  IF (SELECT count(*) FROM public.funnel_events WHERE created_at > now() - interval '1 hour') >= 20000 THEN RETURN false; END IF;
  INSERT INTO public.funnel_events (correlation_id, event, channel, country, intent, ruleset_version, is_test)
  VALUES (_correlation_id, _event, COALESCE(_channel, 'web'), _country, _intent, _ruleset_version, COALESCE(_is_test, false))
  ON CONFLICT (correlation_id, event) DO NOTHING;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.record_public_funnel_event(text, uuid, text, text, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_public_funnel_event(text, uuid, text, text, text, text, text, boolean) TO service_role;

-- Direct calls now need a signed-in account.
REVOKE EXECUTE ON FUNCTION public.record_funnel_event(uuid, text, text, text, text, text, boolean) FROM anon;