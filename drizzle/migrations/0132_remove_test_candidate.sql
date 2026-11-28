ALTER TABLE public.native_voice_events DISABLE TRIGGER native_voice_events_immutable;
ALTER TABLE public.native_voice_candidates DISABLE TRIGGER native_voice_candidate_guard;
DELETE FROM public.native_voice_events WHERE action IN ('CANDIDATE_ADDED','CANDIDATE_STEP') AND details->>'candidateId' = '89935c38-60ef-4f21-9f34-ce37a8e3c738';
DELETE FROM public.native_voice_candidates WHERE id = '89935c38-60ef-4f21-9f34-ce37a8e3c738' AND pseudonym = 'TEST-FICTIF-A-SUPPRIMER';
ALTER TABLE public.native_voice_candidates ENABLE TRIGGER native_voice_candidate_guard;
ALTER TABLE public.native_voice_events ENABLE TRIGGER native_voice_events_immutable;