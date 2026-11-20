CREATE OR REPLACE FUNCTION public.is_approved_partner() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.partner_applications WHERE user_id = auth.uid() AND status = 'APPROVED')
$$;
REVOKE ALL ON FUNCTION public.is_approved_partner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_approved_partner() TO authenticated, service_role;

ALTER POLICY "Partner reads own orders" ON public.service_orders
  USING (partner_user_id = auth.uid() AND public.is_approved_partner() AND public.second_step_ok());