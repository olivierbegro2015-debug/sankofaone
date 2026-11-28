DROP POLICY "Assigned partner reads appointment" ON public.expert_appointments;
CREATE POLICY "Assigned partner reads appointment" ON public.expert_appointments FOR SELECT TO authenticated
USING (partner_user_id = auth.uid() AND public.is_approved_partner() AND public.second_step_ok());