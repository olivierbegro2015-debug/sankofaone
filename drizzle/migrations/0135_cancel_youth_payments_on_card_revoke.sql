CREATE OR REPLACE FUNCTION public.youth_card_cancel_pending_on_revoke()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF OLD.status = 'verified' AND NEW.status IS DISTINCT FROM 'verified' THEN
    UPDATE public.payments SET status = 'CANCELLED', updated_at = now()
      WHERE user_id = NEW.user_id AND discount_source = 'youth_card' AND status = 'PENDING';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.youth_card_cancel_pending_on_revoke() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS youth_card_cancel_pending_on_revoke ON public.youth_card_links;
CREATE TRIGGER youth_card_cancel_pending_on_revoke AFTER UPDATE OF status ON public.youth_card_links
  FOR EACH ROW EXECUTE FUNCTION public.youth_card_cancel_pending_on_revoke();