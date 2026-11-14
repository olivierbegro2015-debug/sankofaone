CREATE TABLE public.automation_state (
  id text PRIMARY KEY CHECK (id IN ('proof_scan', 'reminders', 'security_check')),
  lease_until timestamptz,
  paused_reason text,
  paused_at timestamptz,
  last_run_at timestamptz,
  last_result jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.automation_state TO service_role;
ALTER TABLE public.automation_state ENABLE ROW LEVEL SECURITY;
INSERT INTO public.automation_state (id) VALUES ('proof_scan'), ('reminders'), ('security_check') ON CONFLICT DO NOTHING;

CREATE TABLE public.security_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level text NOT NULL CHECK (level IN ('OK', 'WARN', 'ALERT')),
  findings jsonb NOT NULL DEFAULT '[]'::jsonb,
  rules_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX security_reports_created_idx ON public.security_reports (created_at DESC);
GRANT ALL ON public.security_reports TO service_role;
ALTER TABLE public.security_reports ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.login_devices (
  user_id uuid NOT NULL,
  device_hash text NOT NULL CHECK (char_length(device_hash) = 64),
  country text CHECK (country IS NULL OR country ~ '^[A-Z]{2}$'),
  label text CHECK (label IS NULL OR char_length(label) <= 80),
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, device_hash)
);
GRANT ALL ON public.login_devices TO service_role;
ALTER TABLE public.login_devices ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.email_notification_log DROP CONSTRAINT email_notification_log_kind_check;
ALTER TABLE public.email_notification_log ADD CONSTRAINT email_notification_log_kind_check CHECK (kind IN ('dossier_received', 'appointment_reminder', 'security_alert', 'action_reminder'));
ALTER TABLE public.email_notification_prefs DROP CONSTRAINT email_notification_prefs_kind_check;
ALTER TABLE public.email_notification_prefs ADD CONSTRAINT email_notification_prefs_kind_check CHECK (kind IN ('dossier_received', 'appointment_reminder', 'action_reminder'));

-- Read-only self check of the database security posture, run daily by the server (service role only).
CREATE OR REPLACE FUNCTION public.security_self_check()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  out jsonb := '[]'::jsonb;
  r record;
BEGIN
  FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity LOOP
    out := out || jsonb_build_object('level', 'ALERT', 'key', 'rls_off', 'label', 'Table sans protection par ligne', 'detail', r.relname);
  END LOOP;
  FOR r IN SELECT table_name, string_agg(privilege_type, ', ') AS p FROM information_schema.role_table_grants WHERE grantee = 'anon' AND table_schema = 'public' GROUP BY table_name LOOP
    out := out || jsonb_build_object('level', 'ALERT', 'key', 'anon_grant', 'label', 'Droits ouverts aux visiteurs anonymes', 'detail', r.table_name || ' : ' || r.p);
  END LOOP;
  FOR r IN SELECT table_name, string_agg(privilege_type, ', ') AS p FROM information_schema.role_table_grants WHERE grantee = 'authenticated' AND table_schema = 'public' AND privilege_type IN ('INSERT', 'DELETE', 'TRUNCATE') GROUP BY table_name LOOP
    out := out || jsonb_build_object('level', 'WARN', 'key', 'auth_write_grant', 'label', 'Écriture directe ouverte aux comptes connectés', 'detail', r.table_name || ' : ' || r.p);
  END LOOP;
  FOR r IN SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.prosecdef AND has_function_privilege('anon', p.oid, 'EXECUTE') LOOP
    out := out || jsonb_build_object('level', 'WARN', 'key', 'anon_definer', 'label', 'Fonction privilégiée appelable sans connexion', 'detail', r.proname);
  END LOOP;
  FOR r IN SELECT id FROM storage.buckets WHERE public LOOP
    out := out || jsonb_build_object('level', 'ALERT', 'key', 'public_bucket', 'label', 'Espace de fichiers public', 'detail', r.id);
  END LOOP;
  SELECT count(*) AS n INTO r FROM public.document_generation_jobs WHERE state IN ('RUNNING', 'PENDING') AND updated_at < now() - interval '1 hour';
  IF r.n > 0 THEN out := out || jsonb_build_object('level', 'WARN', 'key', 'stuck_jobs', 'label', 'Productions de documents bloquées', 'detail', r.n::text); END IF;
  SELECT count(*) AS n INTO r FROM public.auth_security_events WHERE result <> 'ok' AND created_at > now() - interval '24 hours';
  IF r.n >= 50 THEN out := out || jsonb_build_object('level', 'ALERT', 'key', 'auth_failures', 'label', 'Beaucoup d’échecs de connexion en 24 h', 'detail', r.n::text);
  ELSIF r.n >= 10 THEN out := out || jsonb_build_object('level', 'WARN', 'key', 'auth_failures', 'label', 'Échecs de connexion en 24 h', 'detail', r.n::text); END IF;
  FOR r IN SELECT id, paused_reason FROM public.automation_state WHERE paused_reason IS NOT NULL UNION ALL SELECT 'legal_watch', paused_reason FROM public.legal_watch_state WHERE paused_reason IS NOT NULL LOOP
    out := out || jsonb_build_object('level', 'WARN', 'key', 'job_paused', 'label', 'Tâche automatique en pause', 'detail', r.id || ' : ' || r.paused_reason);
  END LOOP;
  RETURN out;
END;
$$;
REVOKE ALL ON FUNCTION public.security_self_check() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.security_self_check() TO service_role;