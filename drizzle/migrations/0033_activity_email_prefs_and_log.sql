-- Activity e-mails (dossier received, appointment reminder): client choices and a send log for deduplication.
CREATE TABLE public.email_notification_prefs (
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('dossier_received', 'appointment_reminder')),
  enabled boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind)
);
GRANT ALL ON public.email_notification_prefs TO service_role;
ALTER TABLE public.email_notification_prefs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.email_notification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  business_id uuid,
  kind text NOT NULL CHECK (kind IN ('dossier_received', 'appointment_reminder')),
  dedupe_key text NOT NULL UNIQUE CHECK (char_length(dedupe_key) <= 200),
  lang text NOT NULL DEFAULT 'fr' CHECK (lang IN ('fr', 'en', 'pt', 'es', 'ar')),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'SUPPRESSED', 'FAILED')),
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
CREATE INDEX email_notification_log_user_idx ON public.email_notification_log (user_id, created_at DESC);
GRANT ALL ON public.email_notification_log TO service_role;
ALTER TABLE public.email_notification_log ENABLE ROW LEVEL SECURITY;
CREATE INDEX expert_appointments_reminder_idx ON public.expert_appointments (status, scheduled_at);