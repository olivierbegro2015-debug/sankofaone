-- V6.0 P2 : moindre privilège. Comportement inchangé : aucune politique RLS n'autorise anon, et seules
-- notifications/profiles ont une politique d'écriture (UPDATE) pour authenticated. Les écritures métier
-- passent par le serveur (service_role) et les fonctions SECURITY DEFINER, non concernées.
-- Retour arrière : GRANT SELECT, INSERT, UPDATE, DELETE ON <table> TO anon, authenticated.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t.relname);
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.%I FROM authenticated', t.relname);
  END LOOP;
END $$;
GRANT UPDATE ON public.notifications TO authenticated;
GRANT UPDATE ON public.profiles TO authenticated;