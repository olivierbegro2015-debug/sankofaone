DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['ai_interactions','automation_state','document_correction_decisions','document_corrections','document_prechecks','legal_watch_countries','legal_watch_items','legal_watch_state','login_devices','native_voice_corpus_clips','native_voice_corpus_reviews','native_voice_events','native_voice_phrases','native_voice_recordings','native_voice_speakers','native_voice_validations','security_reports','travel_requests','voice_engines','whatsapp_voice_messages','whatsapp_webhook_events'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;
GRANT SELECT ON public.whatsapp_webhook_events TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;