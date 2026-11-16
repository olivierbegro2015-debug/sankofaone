-- Changement d'activité : la fiche prend la nouvelle activité au moment où la demande passe à « fiche mise à jour » (preuve vérifiée).
CREATE OR REPLACE FUNCTION public.corporate_change_apply_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE next_activity text;
BEGIN
  IF NEW.change_type = 'ACTIVITE' AND NEW.status = 'APPLIED' AND OLD.status <> 'APPLIED' THEN
    next_activity := trim(coalesce(NEW.answers->>'newActivity', ''));
    IF length(next_activity) < 10 THEN RAISE EXCEPTION 'new activity missing'; END IF;
    IF NEW.answers->>'mode' = 'ADD' THEN next_activity := trim(coalesce(NEW.answers->>'currentActivity', '')) || ' ; ' || next_activity; END IF;
    UPDATE public.businesses SET activity = next_activity WHERE id = NEW.business_id;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.corporate_change_apply_activity() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER corporate_change_apply_activity AFTER UPDATE OF status ON public.corporate_change_requests
  FOR EACH ROW EXECUTE FUNCTION public.corporate_change_apply_activity();