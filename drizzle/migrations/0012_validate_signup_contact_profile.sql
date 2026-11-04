CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE display_name text; contact_phone text;
BEGIN
  display_name := btrim(COALESCE(NULLIF(NEW.raw_user_meta_data->>'name',''), NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email,''),'@',1), 'Utilisateur'));
  IF length(display_name)>120 THEN RAISE EXCEPTION 'Nom trop long'; END IF;
  contact_phone := regexp_replace(COALESCE(NULLIF(NEW.phone,''), NEW.raw_user_meta_data->>'contact_phone',''),'[[:space:]().-]','','g');
  IF contact_phone <> '' AND contact_phone !~ '^\+[1-9][0-9]{7,14}$' THEN RAISE EXCEPTION 'Téléphone invalide'; END IF;
  INSERT INTO public.profiles(id,name,email,phone,phone_verified) VALUES(NEW.id,display_name,COALESCE(NEW.email,''),contact_phone,false) ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC,anon,authenticated;