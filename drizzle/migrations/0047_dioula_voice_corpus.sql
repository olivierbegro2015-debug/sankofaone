ALTER TABLE public.native_voice_speakers DROP CONSTRAINT native_voice_speakers_lang_check;
ALTER TABLE public.native_voice_speakers ADD CONSTRAINT native_voice_speakers_lang_check CHECK (lang IN ('emk','sef','bet','any','bci','dyu'));
ALTER TABLE public.native_voice_phrases DROP CONSTRAINT native_voice_phrases_lang_check;
ALTER TABLE public.native_voice_phrases ADD CONSTRAINT native_voice_phrases_lang_check CHECK (lang IN ('emk','sef','bet','any','bci','dyu'));
ALTER TABLE public.native_voice_speakers DROP CONSTRAINT native_voice_speakers_consent_method_check;
ALTER TABLE public.native_voice_speakers ADD CONSTRAINT native_voice_speakers_consent_method_check CHECK (consent_method IN ('FORM_SIGNED','ORAL_RECORDED','PUBLIC_LICENCE'));
ALTER TABLE public.native_voice_speakers DROP CONSTRAINT native_voice_speakers_rights_type_check;
ALTER TABLE public.native_voice_speakers ADD CONSTRAINT native_voice_speakers_rights_type_check CHECK (rights_type IN ('CESSION','LICENCE_NON_EXCLUSIVE','LICENCE_EXCLUSIVE','CC0'));
ALTER TABLE public.native_voice_speakers ADD COLUMN corpus_contributor_ref text CHECK (corpus_contributor_ref IS NULL OR corpus_contributor_ref ~ '^[a-f0-9]{16}$');
CREATE UNIQUE INDEX native_voice_speakers_corpus_ref_idx ON public.native_voice_speakers (lang, corpus_contributor_ref) WHERE corpus_contributor_ref IS NOT NULL;
ALTER TABLE public.native_voice_recordings DROP CONSTRAINT native_voice_recordings_source_check;
ALTER TABLE public.native_voice_recordings ADD CONSTRAINT native_voice_recordings_source_check CHECK (source IN ('MOBILE','IMPORT','CORPUS'));

CREATE TABLE public.native_voice_corpus_clips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  lang text NOT NULL CHECK (lang IN ('dyu')),
  source text NOT NULL CHECK (source IN ('COMMON_VOICE')),
  corpus_version text NOT NULL CHECK (corpus_version ~ '^cv-corpus-[0-9.]+-[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  licence text NOT NULL CHECK (licence IN ('CC0-1.0')),
  source_path text NOT NULL CHECK (source_path ~ '^common_voice_[a-z]{2,3}_[0-9]{1,12}\.mp3$'),
  source_sentence_id text NOT NULL CHECK (source_sentence_id ~ '^[a-f0-9]{16,128}$'),
  sentence text NOT NULL CHECK (char_length(sentence) BETWEEN 1 AND 500),
  contributor_ref text NOT NULL CHECK (contributor_ref ~ '^[a-f0-9]{16}$'),
  age_bracket text NOT NULL CHECK (age_bracket IN ('twenties','thirties','fourties','fifties','sixties','seventies','eighties','nineties')),
  up_votes integer NOT NULL CHECK (up_votes >= 0),
  down_votes integer NOT NULL CHECK (down_votes >= 0),
  storage_path text NOT NULL UNIQUE,
  mime text NOT NULL CHECK (mime IN ('audio/mpeg')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0),
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms > 0),
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  imported_by uuid NOT NULL,
  imported_by_name text NOT NULL DEFAULT '',
  UNIQUE (corpus_version, source_path),
  CHECK (up_votes > down_votes)
);
GRANT ALL ON public.native_voice_corpus_clips TO service_role;
ALTER TABLE public.native_voice_corpus_clips ENABLE ROW LEVEL SECURITY;
CREATE INDEX native_voice_corpus_clips_lang_idx ON public.native_voice_corpus_clips (lang, created_at);
CREATE TRIGGER native_voice_corpus_clips_immutable BEFORE DELETE OR UPDATE ON public.native_voice_corpus_clips FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE public.native_voice_corpus_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  clip_id uuid NOT NULL REFERENCES public.native_voice_corpus_clips(id),
  decision text NOT NULL CHECK (decision IN ('SELECTED','DISCARDED')),
  audio_matches_text boolean NOT NULL,
  intent text CHECK (intent IS NULL OR intent ~ '^[a-z_]{2,40}$'),
  role text CHECK (role IS NULL OR role IN ('DJELI','USER')),
  dialect text NOT NULL DEFAULT '' CHECK (char_length(dialect) <= 80),
  translation_fr text CHECK (translation_fr IS NULL OR char_length(translation_fr) BETWEEN 1 AND 500),
  comment text NOT NULL CHECK (char_length(comment) BETWEEN 3 AND 1000),
  reviewer_profile text NOT NULL CHECK (reviewer_profile IN ('LOCUTEUR_NATIF')),
  native_declared boolean NOT NULL CHECK (native_declared),
  phrase_id uuid REFERENCES public.native_voice_phrases(id),
  reviewed_by uuid NOT NULL,
  reviewed_by_name text NOT NULL DEFAULT '',
  CHECK (decision <> 'SELECTED' OR (audio_matches_text AND intent IS NOT NULL AND role IS NOT NULL AND translation_fr IS NOT NULL AND phrase_id IS NOT NULL))
);
GRANT ALL ON public.native_voice_corpus_reviews TO service_role;
ALTER TABLE public.native_voice_corpus_reviews ENABLE ROW LEVEL SECURITY;
CREATE INDEX native_voice_corpus_reviews_clip_idx ON public.native_voice_corpus_reviews (clip_id, created_at DESC);
CREATE UNIQUE INDEX native_voice_corpus_reviews_one_selection ON public.native_voice_corpus_reviews (clip_id) WHERE decision = 'SELECTED';
CREATE TRIGGER native_voice_corpus_reviews_immutable BEFORE DELETE OR UPDATE ON public.native_voice_corpus_reviews FOR EACH ROW EXECUTE FUNCTION public.block_change();

ALTER TABLE public.native_voice_phrases ADD COLUMN source_clip_id uuid REFERENCES public.native_voice_corpus_clips(id);
ALTER TABLE public.native_voice_recordings ADD COLUMN source_clip_id uuid REFERENCES public.native_voice_corpus_clips(id);
CREATE UNIQUE INDEX native_voice_phrases_source_clip_idx ON public.native_voice_phrases (source_clip_id) WHERE source_clip_id IS NOT NULL;