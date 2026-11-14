-- Voix natives : une phrase validée reste en aperçu réservé à l'équipe jusqu'à son ouverture explicite aux clients.
-- L'ouverture est liée à l'enregistrement et à la révision exacts qui ont été validés et écoutés.
ALTER TABLE public.native_voice_phrases
  ADD COLUMN audience text NOT NULL DEFAULT 'STAFF' CHECK (audience IN ('STAFF', 'PUBLIC')),
  ADD COLUMN published_recording_id uuid REFERENCES public.native_voice_recordings(id),
  ADD COLUMN published_revision integer,
  ADD COLUMN published_at timestamptz,
  ADD COLUMN published_by uuid,
  ADD COLUMN published_by_name text NOT NULL DEFAULT '';
ALTER TABLE public.native_voice_phrases
  ADD CONSTRAINT native_voice_phrases_publication_chk CHECK (
    audience <> 'PUBLIC' OR (published_recording_id IS NOT NULL AND published_revision IS NOT NULL AND published_at IS NOT NULL AND published_by IS NOT NULL)
  );
COMMENT ON COLUMN public.native_voice_phrases.audience IS 'STAFF = aperçu équipe (admins CI ou globaux) ; PUBLIC = jouée aux clients, seulement pour published_recording_id + published_revision.';