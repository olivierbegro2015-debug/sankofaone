ALTER TABLE public.automation_state DROP CONSTRAINT IF EXISTS automation_state_id_check;
ALTER TABLE public.automation_state ADD CONSTRAINT automation_state_id_check CHECK (id IN ('proof_scan', 'reminders', 'security_check', 'daily'));
INSERT INTO public.automation_state (id) VALUES ('daily') ON CONFLICT DO NOTHING;