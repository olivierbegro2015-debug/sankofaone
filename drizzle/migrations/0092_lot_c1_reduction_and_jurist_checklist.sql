ALTER TABLE public.act_template_validations ADD COLUMN IF NOT EXISTS checklist jsonb;
ALTER TABLE public.act_template_validations ADD CONSTRAINT act_template_validations_checklist_shape
  CHECK (checklist IS NULL OR (jsonb_typeof(checklist) = 'object' AND jsonb_typeof(checklist->'checked') = 'array' AND jsonb_typeof(checklist->'opinions') = 'object' AND coalesce(checklist->>'version', '') <> '')) NOT VALID;
COMMENT ON COLUMN public.act_template_validations.checklist IS 'Jurist checklist answer: version, checked point ids, written opinions per question. Required for APPROVED rows from 0092 on.';

CREATE OR REPLACE FUNCTION public.act_template_validations_check()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'act template validations are append-only'; END IF;
  IF NEW.designation_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.reviewer_designations d WHERE d.id = NEW.designation_id AND d.user_id = NEW.reviewer_id
                   AND d.revoked_at IS NULL AND 'acts' = ANY(d.rights) AND NEW.country = ANY(d.countries)) THEN
      RAISE EXCEPTION 'only a designated local jurist for this country can validate act templates';
    END IF;
  ELSIF NOT (public.has_role(NEW.reviewer_id, 'admin') AND EXISTS (SELECT 1 FROM public.admin_scopes s WHERE s.user_id = NEW.reviewer_id AND s.scope IN ('ALL', NEW.country))) THEN
    RAISE EXCEPTION 'only a designated local jurist for this country can validate act templates';
  END IF;
  IF NEW.decision = 'APPROVED' AND (NEW.checklist IS NULL OR jsonb_array_length(NEW.checklist->'checked') < 1) THEN
    RAISE EXCEPTION 'an approval requires the completed jurist checklist';
  END IF;
  RETURN NEW;
END; $function$;