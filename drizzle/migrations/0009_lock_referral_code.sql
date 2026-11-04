CREATE OR REPLACE FUNCTION public.keep_referral_code() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.referral_code := OLD.referral_code;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profiles_keep_referral_code ON public.profiles;
CREATE TRIGGER profiles_keep_referral_code BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.keep_referral_code();