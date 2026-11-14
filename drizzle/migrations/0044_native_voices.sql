-- Voix natives de Djeli : corpus consenti, validé par des locuteurs, et moteurs vocaux sous droits vérifiés.
CREATE TABLE public.native_voice_speakers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  lang text NOT NULL CHECK (lang IN ('emk', 'sef', 'bet', 'any', 'bci')),
  country text NOT NULL DEFAULT 'CI' CHECK (country ~ '^[A-Z]{2}$'),
  pseudonym text NOT NULL CHECK (char_length(pseudonym) BETWEEN 2 AND 80),
  dialect text NOT NULL DEFAULT '' CHECK (char_length(dialect) <= 80),
  region text NOT NULL DEFAULT '' CHECK (char_length(region) <= 80),
  adult_declared boolean NOT NULL CHECK (adult_declared),
  consent_version text NOT NULL,
  consent_date date NOT NULL,
  consent_method text NOT NULL CHECK (consent_method IN ('FORM_SIGNED', 'ORAL_RECORDED')),
  consent_record boolean NOT NULL CHECK (consent_record),
  consent_store boolean NOT NULL CHECK (consent_store),
  consent_play_app boolean NOT NULL,
  consent_whatsapp boolean NOT NULL,
  consent_commercial boolean NOT NULL,
  consent_training boolean NOT NULL,
  rights_type text NOT NULL CHECK (rights_type IN ('CESSION', 'LICENCE_NON_EXCLUSIVE', 'LICENCE_EXCLUSIVE')),
  rights_holder text NOT NULL CHECK (char_length(rights_holder) BETWEEN 2 AND 160),
  remuneration text NOT NULL DEFAULT '' CHECK (char_length(remuneration) <= 300),
  evidence_path text,
  evidence_sha256 text,
  evidence_mime text,
  collected_by uuid NOT NULL,
  collected_by_name text NOT NULL DEFAULT '',
  withdrawn_at timestamptz,
  withdrawn_by uuid,
  withdrawal_reason text
);
GRANT ALL ON public.native_voice_speakers TO service_role;
ALTER TABLE public.native_voice_speakers ENABLE ROW LEVEL SECURITY;
CREATE INDEX native_voice_speakers_lang_idx ON public.native_voice_speakers (lang, country);

-- Le consentement enregistré ne se réécrit pas : seuls la preuve (une fois) et le retrait (définitif) peuvent être ajoutés.
CREATE OR REPLACE FUNCTION public.native_voice_speaker_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'native voice speakers cannot be deleted'; END IF;
  IF (to_jsonb(NEW) - ARRAY['evidence_path','evidence_sha256','evidence_mime','withdrawn_at','withdrawn_by','withdrawal_reason'])
     IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['evidence_path','evidence_sha256','evidence_mime','withdrawn_at','withdrawn_by','withdrawal_reason']) THEN
    RAISE EXCEPTION 'consent fields are immutable';
  END IF;
  IF OLD.evidence_path IS NOT NULL AND NEW.evidence_path IS DISTINCT FROM OLD.evidence_path THEN RAISE EXCEPTION 'consent evidence already recorded'; END IF;
  IF OLD.withdrawn_at IS NOT NULL AND (NEW.withdrawn_at IS DISTINCT FROM OLD.withdrawn_at OR NEW.withdrawn_by IS DISTINCT FROM OLD.withdrawn_by OR NEW.withdrawal_reason IS DISTINCT FROM OLD.withdrawal_reason) THEN RAISE EXCEPTION 'withdrawal is final'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER native_voice_speakers_guard BEFORE UPDATE OR DELETE ON public.native_voice_speakers FOR EACH ROW EXECUTE FUNCTION public.native_voice_speaker_guard();

CREATE TABLE public.native_voice_phrases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  lang text NOT NULL CHECK (lang IN ('emk', 'sef', 'bet', 'any', 'bci')),
  country text NOT NULL DEFAULT 'CI' CHECK (country ~ '^[A-Z]{2}$'),
  intent text NOT NULL CHECK (intent ~ '^[a-z_]{2,40}$'),
  role text NOT NULL CHECK (role IN ('DJELI', 'USER')),
  dialect text NOT NULL DEFAULT '' CHECK (char_length(dialect) <= 80),
  transcription text NOT NULL CHECK (char_length(transcription) BETWEEN 1 AND 500),
  translation_fr text NOT NULL CHECK (char_length(translation_fr) BETWEEN 1 AND 500),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 1000),
  revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
  retired_at timestamptz,
  created_by uuid NOT NULL,
  created_by_name text NOT NULL DEFAULT ''
);
GRANT ALL ON public.native_voice_phrases TO service_role;
ALTER TABLE public.native_voice_phrases ENABLE ROW LEVEL SECURITY;
CREATE INDEX native_voice_phrases_lang_idx ON public.native_voice_phrases (lang, country, intent);
CREATE OR REPLACE FUNCTION public.native_voice_no_delete() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'deletion is not allowed on %', TG_TABLE_NAME; END $$;
CREATE TRIGGER native_voice_phrases_no_delete BEFORE DELETE ON public.native_voice_phrases FOR EACH ROW EXECUTE FUNCTION public.native_voice_no_delete();

CREATE TABLE public.native_voice_recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  phrase_id uuid NOT NULL REFERENCES public.native_voice_phrases(id),
  phrase_revision integer NOT NULL,
  speaker_id uuid NOT NULL REFERENCES public.native_voice_speakers(id),
  lang text NOT NULL,
  storage_path text NOT NULL UNIQUE,
  mime text NOT NULL CHECK (mime IN ('audio/wav', 'audio/mpeg')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0),
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms > 0),
  sha256 text NOT NULL,
  source text NOT NULL CHECK (source IN ('MOBILE', 'IMPORT')),
  uploaded_by uuid NOT NULL,
  uploaded_by_name text NOT NULL DEFAULT '',
  purged_at timestamptz,
  purge_reason text
);
GRANT ALL ON public.native_voice_recordings TO service_role;
ALTER TABLE public.native_voice_recordings ENABLE ROW LEVEL SECURITY;
CREATE INDEX native_voice_recordings_phrase_idx ON public.native_voice_recordings (phrase_id, created_at DESC);
CREATE INDEX native_voice_recordings_speaker_idx ON public.native_voice_recordings (speaker_id);
-- Un enregistrement ne change jamais ; il peut seulement être marqué effacé (retrait du consentement), une seule fois.
CREATE OR REPLACE FUNCTION public.native_voice_recording_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'recordings cannot be deleted'; END IF;
  IF (to_jsonb(NEW) - ARRAY['purged_at','purge_reason']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['purged_at','purge_reason']) THEN RAISE EXCEPTION 'recordings are immutable'; END IF;
  IF OLD.purged_at IS NOT NULL THEN RAISE EXCEPTION 'recording already purged'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER native_voice_recordings_guard BEFORE UPDATE OR DELETE ON public.native_voice_recordings FOR EACH ROW EXECUTE FUNCTION public.native_voice_recording_guard();

CREATE TABLE public.native_voice_validations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  phrase_id uuid NOT NULL REFERENCES public.native_voice_phrases(id),
  phrase_revision integer NOT NULL,
  recording_id uuid NOT NULL REFERENCES public.native_voice_recordings(id),
  decision text NOT NULL CHECK (decision IN ('APPROVED', 'CHANGES_REQUESTED', 'REJECTED')),
  audio_ok boolean NOT NULL,
  transcription_ok boolean NOT NULL,
  translation_ok boolean NOT NULL,
  intent_ok boolean NOT NULL,
  reviewer_profile text NOT NULL CHECK (reviewer_profile IN ('LOCUTEUR_NATIF', 'LINGUISTE')),
  comment text NOT NULL CHECK (char_length(comment) BETWEEN 3 AND 1000),
  reviewed_by uuid NOT NULL,
  reviewed_by_name text NOT NULL DEFAULT '',
  CHECK (decision <> 'APPROVED' OR (audio_ok AND transcription_ok AND translation_ok AND intent_ok))
);
GRANT ALL ON public.native_voice_validations TO service_role;
ALTER TABLE public.native_voice_validations ENABLE ROW LEVEL SECURITY;
CREATE INDEX native_voice_validations_phrase_idx ON public.native_voice_validations (phrase_id, created_at DESC);
CREATE TRIGGER native_voice_validations_immutable BEFORE DELETE OR UPDATE ON public.native_voice_validations FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE public.voice_engines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  lang text NOT NULL CHECK (lang ~ '^[a-z]{2,3}$'),
  kind text NOT NULL CHECK (kind IN ('ASR', 'TTS')),
  provider text NOT NULL CHECK (char_length(provider) BETWEEN 2 AND 80),
  model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 120),
  endpoint_env text NOT NULL CHECK (endpoint_env ~ '^[A-Z][A-Z0-9_]{2,60}$'),
  key_env text NOT NULL CHECK (key_env ~ '^[A-Z][A-Z0-9_]{2,60}$'),
  licence text NOT NULL DEFAULT '' CHECK (char_length(licence) <= 300),
  commercial_rights_verified boolean NOT NULL DEFAULT false,
  rights_evidence text NOT NULL DEFAULT '' CHECK (char_length(rights_evidence) <= 1000),
  verified_by uuid,
  verified_by_name text NOT NULL DEFAULT '',
  verified_at timestamptz,
  enabled boolean NOT NULL DEFAULT false,
  UNIQUE (lang, kind, provider, model),
  CHECK (NOT enabled OR (commercial_rights_verified AND char_length(rights_evidence) >= 10 AND verified_by IS NOT NULL AND verified_at IS NOT NULL))
);
GRANT ALL ON public.voice_engines TO service_role;
ALTER TABLE public.voice_engines ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.native_voice_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  lang text,
  phrase_id uuid,
  speaker_id uuid,
  recording_id uuid,
  action text NOT NULL CHECK (action ~ '^[A-Z_]{3,60}$'),
  actor_id uuid NOT NULL,
  actor_name text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT ALL ON public.native_voice_events TO service_role;
ALTER TABLE public.native_voice_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX native_voice_events_lang_idx ON public.native_voice_events (lang, created_at DESC);
CREATE TRIGGER native_voice_events_immutable BEFORE DELETE OR UPDATE ON public.native_voice_events FOR EACH ROW EXECUTE FUNCTION public.block_change();

-- Messages vocaux WhatsApp reçus : référence Meta seulement (aucun fichier téléchargé sans moteur de transcription autorisé).
CREATE TABLE public.whatsapp_voice_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  message_id text NOT NULL UNIQUE CHECK (char_length(message_id) <= 200),
  wa_hash text NOT NULL,
  media_id text CHECK (media_id IS NULL OR char_length(media_id) <= 200),
  mime text CHECK (mime IS NULL OR char_length(mime) <= 80),
  is_voice boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED', 'TRANSCRIBED', 'UNSUPPORTED'))
);
GRANT ALL ON public.whatsapp_voice_messages TO service_role;
ALTER TABLE public.whatsapp_voice_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX whatsapp_voice_messages_created_idx ON public.whatsapp_voice_messages (created_at);