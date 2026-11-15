-- V6.2 P0-3. Retour arrière : recréer chaque politique avec USING (public.has_role(auth.uid(), 'admin') AND public.second_step_ok())
-- (et sans second_step_ok() pour « Admins read the WhatsApp inbox »).
CREATE OR REPLACE FUNCTION public.is_global_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin')
     AND EXISTS (SELECT 1 FROM public.admin_scopes s WHERE s.user_id = auth.uid() AND s.scope = 'ALL')
$$;
REVOKE ALL ON FUNCTION public.is_global_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_global_admin() TO authenticated, service_role;

DROP POLICY IF EXISTS "Admins read the WhatsApp inbox" ON public.whatsapp_webhook_events;
CREATE POLICY "Global admins read the WhatsApp inbox" ON public.whatsapp_webhook_events FOR SELECT TO authenticated
  USING (public.is_global_admin() AND public.second_step_ok());

DROP POLICY IF EXISTS "Admins read WhatsApp contacts" ON public.whatsapp_contacts;
CREATE POLICY "Global admins read WhatsApp contacts" ON public.whatsapp_contacts FOR SELECT TO authenticated
  USING (public.is_global_admin() AND public.second_step_ok());

DROP POLICY IF EXISTS "Admins read the WhatsApp technical log" ON public.whatsapp_events;
CREATE POLICY "Global admins read the WhatsApp technical log" ON public.whatsapp_events FOR SELECT TO authenticated
  USING (public.is_global_admin() AND public.second_step_ok());

DROP POLICY IF EXISTS "Admins read applications" ON public.partner_applications;
CREATE POLICY "Global admins read applications" ON public.partner_applications FOR SELECT TO authenticated
  USING (public.is_global_admin() AND public.second_step_ok());

DROP POLICY IF EXISTS "staff read newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Global admins read newsletter" ON public.newsletter_subscribers FOR SELECT TO authenticated
  USING (public.is_global_admin() AND public.second_step_ok());

DROP POLICY IF EXISTS "Admins read funnel events" ON public.funnel_events;
CREATE POLICY "Global admins read funnel events" ON public.funnel_events FOR SELECT TO authenticated
  USING (public.is_global_admin() AND public.second_step_ok());