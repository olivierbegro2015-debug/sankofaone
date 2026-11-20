REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (name) ON public.profiles TO authenticated;
COMMENT ON TABLE public.profiles IS 'Signed-in users may only change their own display name from the browser; email, phone, verification flags and referral code are written by server functions only.';