CREATE TABLE public.whatsapp_advisors (user_id uuid PRIMARY KEY, granted_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.whatsapp_advisors TO service_role;
ALTER TABLE public.whatsapp_advisors ENABLE ROW LEVEL SECURITY;
INSERT INTO public.whatsapp_advisors(user_id)
SELECT DISTINCT ur.user_id FROM public.user_roles ur
JOIN public.admin_scopes s ON s.user_id = ur.user_id AND s.scope = 'ALL'
WHERE ur.role = 'admin' ON CONFLICT DO NOTHING;