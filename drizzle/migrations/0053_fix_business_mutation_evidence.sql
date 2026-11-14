CREATE OR REPLACE FUNCTION public.record_mutation_evidence()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE bid uuid;
BEGIN
  -- Read the business id through jsonb: businesses rows have no business_id column, and a direct NEW.business_id
  -- reference fails to resolve on that table.
  IF TG_TABLE_NAME = 'businesses' THEN
    bid := NEW.id;
  ELSE
    bid := (to_jsonb(NEW) ->> 'business_id')::uuid;
  END IF;
  INSERT INTO public.audit(business_id, actor, action, target_id, previous_hash, hash)
  VALUES(bid, COALESCE(auth.uid()::text, 'Sankofa One'), TG_TABLE_NAME || '_' || TG_OP || '_COMMITTED', NEW.id::text, 'GENESIS', 'PENDING');
  RETURN NEW;
END; $function$;