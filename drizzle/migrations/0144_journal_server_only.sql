REVOKE SELECT ON public.journal FROM authenticated;
COMMENT ON POLICY "members read" ON public.journal IS 'DEPRECATED: journal is read only through the server, which checks the paid subscription';