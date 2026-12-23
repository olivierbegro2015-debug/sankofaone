ALTER TABLE public.memberships DROP CONSTRAINT memberships_role_check;
ALTER TABLE public.memberships ADD CONSTRAINT memberships_role_check CHECK (role = ANY (ARRAY['OWNER'::text, 'ASSISTANT'::text, 'CASHIER'::text]));

-- A cashier is a member for the carnet only (server-checked): no direct read of the business data.
CREATE OR REPLACE FUNCTION public.is_member(_business uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.memberships WHERE business_id = _business AND user_id = auth.uid() AND role <> 'CASHIER') AND public.second_step_ok()
$function$;

ALTER POLICY "Members read products" ON public.business_products
  USING ((EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = business_products.business_id AND m.user_id = auth.uid() AND m.role <> 'CASHIER')) AND public.second_step_ok());
ALTER POLICY "Members read business appointments" ON public.expert_appointments
  USING ((EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = expert_appointments.business_id AND m.user_id = auth.uid() AND m.role <> 'CASHIER')) AND public.second_step_ok());
ALTER POLICY "Members read business orders" ON public.service_orders
  USING ((EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = service_orders.business_id AND m.user_id = auth.uid() AND m.role <> 'CASHIER')) AND public.second_step_ok());
ALTER POLICY "Members read certifications" ON public.financial_statement_certifications
  USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = financial_statement_certifications.business_id AND m.user_id = auth.uid() AND m.role <> 'CASHIER'));