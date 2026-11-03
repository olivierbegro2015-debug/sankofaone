GRANT SELECT ON public.profiles, public.businesses, public.memberships, public.records, public.documents, public.journal, public.audit, public.user_roles, public.notifications, public.payments TO authenticated;
GRANT UPDATE (name) ON public.profiles TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.profiles, public.businesses, public.memberships, public.records, public.documents, public.journal, public.audit, public.user_roles, public.notifications, public.payments TO service_role;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_member(uuid) TO authenticated, service_role;