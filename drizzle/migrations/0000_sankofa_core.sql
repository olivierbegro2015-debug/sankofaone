CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, name text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid());

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN INSERT INTO public.profiles(id,name,email) VALUES (NEW.id, COALESCE(NULLIF(NEW.raw_user_meta_data->>'name',''), NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), COALESCE(NEW.email,'')) ON CONFLICT DO NOTHING; RETURN NEW; END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.businesses (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, legal_form text NOT NULL, country text NOT NULL DEFAULT 'CI', activity text NOT NULL, city text NOT NULL, status text NOT NULL DEFAULT 'DRAFT', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.memberships (user_id uuid NOT NULL, business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE, role text NOT NULL CHECK (role IN ('OWNER','ASSISTANT')), PRIMARY KEY (user_id, business_id));
CREATE TABLE public.records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE, kind text NOT NULL, title text NOT NULL, status text NOT NULL, data jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.documents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE, name text NOT NULL, category text NOT NULL, mime_type text NOT NULL, size integer NOT NULL, checksum text NOT NULL, version integer NOT NULL, storage_path text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (business_id, checksum));
CREATE TABLE public.journal (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE, label text NOT NULL, date date NOT NULL, lines jsonb NOT NULL, document_id uuid NOT NULL REFERENCES public.documents(id), status text NOT NULL DEFAULT 'DRAFT', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.audit (seq bigserial PRIMARY KEY, id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE, actor text NOT NULL, action text NOT NULL, target_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), previous_hash text NOT NULL, hash text NOT NULL);
CREATE INDEX ON public.records(business_id, kind); CREATE INDEX ON public.documents(business_id); CREATE INDEX ON public.journal(business_id); CREATE INDEX ON public.audit(business_id, seq); CREATE INDEX ON public.memberships(business_id);

GRANT SELECT ON public.businesses, public.memberships, public.records, public.documents, public.journal, public.audit TO authenticated;
GRANT ALL ON public.businesses, public.memberships, public.records, public.documents, public.journal, public.audit TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.audit_seq_seq TO service_role;

CREATE OR REPLACE FUNCTION public.is_member(_business uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.memberships WHERE business_id = _business AND user_id = auth.uid()) $$;

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY; ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY; ALTER TABLE public.records ENABLE ROW LEVEL SECURITY; ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY; ALTER TABLE public.journal ENABLE ROW LEVEL SECURITY; ALTER TABLE public.audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read" ON public.businesses FOR SELECT TO authenticated USING (public.is_member(id));
CREATE POLICY "own memberships" ON public.memberships FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "members read" ON public.records FOR SELECT TO authenticated USING (public.is_member(business_id));
CREATE POLICY "members read" ON public.documents FOR SELECT TO authenticated USING (public.is_member(business_id));
CREATE POLICY "members read" ON public.journal FOR SELECT TO authenticated USING (public.is_member(business_id));
CREATE POLICY "members read" ON public.audit FOR SELECT TO authenticated USING (public.is_member(business_id));

CREATE OR REPLACE FUNCTION public.block_change() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN RAISE EXCEPTION 'immutable %', TG_TABLE_NAME; END $$;
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON public.audit FOR EACH ROW EXECUTE FUNCTION public.block_change();
CREATE TRIGGER documents_immutable BEFORE UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.block_change();