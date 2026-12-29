-- Stock attached explicitly to a carnet sale; old operations are untouched.
ALTER TABLE public.carnet_ops ADD COLUMN stock_id uuid REFERENCES public.records(id);
ALTER TABLE public.carnet_ops ADD COLUMN stock_quantity bigint;
ALTER TABLE public.carnet_ops ADD COLUMN stock_before bigint;
ALTER TABLE public.carnet_ops ADD COLUMN stock_after bigint;
ALTER TABLE public.carnet_ops ADD COLUMN stock_warning boolean NOT NULL DEFAULT false;
CREATE INDEX carnet_ops_stock_idx ON public.carnet_ops(stock_id) WHERE stock_id IS NOT NULL;
COMMENT ON COLUMN public.carnet_ops.stock_id IS 'Article du registre explicitement choisi pour une vente. Les chiffres avant/après sont calculés par le serveur dans la transaction de la vente.';
CREATE FUNCTION public.carnet_stock_apply() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE item public.records; target public.carnet_ops; before_qty bigint; after_qty bigint; restore_qty bigint;
BEGIN
  -- Sales and stock changes share a business lock; a failed/duplicate insert rolls everything back.
  PERFORM 1 FROM public.businesses WHERE id=NEW.business_id FOR UPDATE;
  NEW.stock_before := NULL; NEW.stock_after := NULL; NEW.stock_warning := false;
  IF NEW.kind='SALE' AND NEW.stock_id IS NOT NULL THEN
    IF NEW.stock_quantity IS NULL OR NEW.stock_quantity < 1 OR NEW.stock_quantity > 1000000000000 THEN
      RAISE EXCEPTION 'Invalid stock quantity' USING ERRCODE='22023';
    END IF;
    SELECT * INTO item FROM public.records WHERE id=NEW.stock_id AND business_id=NEW.business_id AND kind='registry' AND data->>'entryType'='STOCK' AND status='OPEN' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Stock article unavailable' USING ERRCODE='22023'; END IF;
    before_qty := (item.data->>'stockQty')::bigint;
    IF before_qty IS NULL OR before_qty < 0 THEN RAISE EXCEPTION 'Invalid stock balance' USING ERRCODE='22023'; END IF;
    after_qty := greatest(0, before_qty-NEW.stock_quantity);
    NEW.stock_before := before_qty; NEW.stock_after := after_qty; NEW.stock_warning := NEW.stock_quantity > before_qty;
    UPDATE public.records SET data=jsonb_set(data,'{stockQty}',to_jsonb(after_qty)), updated_at=now() WHERE id=item.id;
  ELSIF NEW.stock_id IS NOT NULL OR NEW.stock_quantity IS NOT NULL THEN
    RAISE EXCEPTION 'Stock selection requires a sale' USING ERRCODE='22023';
  END IF;
  IF NEW.kind='CANCEL' THEN
    SELECT * INTO target FROM public.carnet_ops WHERE id=NEW.cancels_id AND business_id=NEW.business_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Cancellation target unavailable' USING ERRCODE='22023'; END IF;
    IF target.kind='SALE' AND target.stock_id IS NOT NULL THEN
      -- Return only the quantity actually deducted, never the shortage that was merely reported.
      restore_qty := target.stock_before-target.stock_after;
      SELECT * INTO item FROM public.records WHERE id=target.stock_id AND business_id=NEW.business_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Stock article unavailable' USING ERRCODE='22023'; END IF;
      before_qty := (item.data->>'stockQty')::bigint;
      after_qty := before_qty+restore_qty;
      IF after_qty > 1000000000000 THEN RAISE EXCEPTION 'Stock balance too large' USING ERRCODE='22023'; END IF;
      NEW.stock_before := before_qty; NEW.stock_after := after_qty;
      UPDATE public.records SET data=jsonb_set(data,'{stockQty}',to_jsonb(after_qty)), updated_at=now() WHERE id=item.id;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.carnet_stock_apply() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.carnet_stock_apply() TO service_role;
CREATE TRIGGER carnet_stock_apply BEFORE INSERT ON public.carnet_ops FOR EACH ROW EXECUTE FUNCTION public.carnet_stock_apply();
