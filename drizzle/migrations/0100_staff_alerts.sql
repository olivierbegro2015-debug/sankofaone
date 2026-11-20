CREATE TABLE public.staff_alert_cursor (
  id text PRIMARY KEY,
  last_seq bigint NOT NULL DEFAULT 0,
  last_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.staff_alert_cursor TO service_role;
ALTER TABLE public.staff_alert_cursor ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.staff_alert_cursor IS 'Back-office alert sweep position (audit seq, payments, partner applications). Service role only.';

ALTER TABLE public.email_notification_log DROP CONSTRAINT email_notification_log_kind_check;
ALTER TABLE public.email_notification_log ADD CONSTRAINT email_notification_log_kind_check CHECK (kind IN ('dossier_received', 'appointment_reminder', 'security_alert', 'action_reminder', 'staff_alert'));