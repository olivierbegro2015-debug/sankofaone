CREATE TABLE public.admin_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  scope text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, scope)
);
GRANT SELECT ON public.admin_scopes TO authenticated;
GRANT ALL ON public.admin_scopes TO service_role;
ALTER TABLE public.admin_scopes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own scopes read" ON public.admin_scopes FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.pending_admin_grants (
  email text NOT NULL,
  scope text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (email, scope)
);
GRANT ALL ON public.pending_admin_grants TO service_role;
ALTER TABLE public.pending_admin_grants ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.apply_pending_admin_grants()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND (OLD.email_confirmed_at IS NULL OR TG_OP = 'INSERT') THEN
    IF EXISTS (SELECT 1 FROM public.pending_admin_grants WHERE lower(email) = lower(NEW.email)) THEN
      INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
      INSERT INTO public.admin_scopes(user_id, scope)
        SELECT NEW.id, scope FROM public.pending_admin_grants WHERE lower(email) = lower(NEW.email)
        ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.apply_pending_admin_grants() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_admin_grants
AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.apply_pending_admin_grants();

INSERT INTO public.pending_admin_grants(email, scope) VALUES
  ('olivier.begro@legalisafrica1.com', 'ALL'), ('olivier.begro@legalisafrica1.com', 'CI');
INSERT INTO public.admin_scopes(user_id, scope)
  SELECT user_id, s FROM public.user_roles, unnest(ARRAY['ALL','CI']) s WHERE role = 'admin'
  ON CONFLICT DO NOTHING;