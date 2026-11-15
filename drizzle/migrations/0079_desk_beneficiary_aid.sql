CREATE TABLE public.desk_aid_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint GENERATED ALWAYS AS IDENTITY,
  application_id uuid NOT NULL REFERENCES public.partner_applications(id) ON DELETE RESTRICT,
  census_id uuid NOT NULL REFERENCES public.desk_census(id) ON DELETE RESTRICT,
  campaign_id uuid NOT NULL REFERENCES public.desk_units(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('PROPOSED','VALIDATED','REJECTED','WITHDRAWN')),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  covered_amount integer NOT NULL DEFAULT 0 CHECK (covered_amount BETWEEN 0 AND 5000000),
  policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  policy_version text NOT NULL DEFAULT '',
  actor_user_id uuid NOT NULL,
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX desk_aid_decisions_census ON public.desk_aid_decisions (census_id, seq DESC);
CREATE INDEX desk_aid_decisions_campaign ON public.desk_aid_decisions (campaign_id, census_id, seq DESC);
GRANT ALL ON public.desk_aid_decisions TO service_role;
ALTER TABLE public.desk_aid_decisions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.desk_aid_decisions_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'desk_aid_decisions is append-only';
END $$;
CREATE TRIGGER desk_aid_decisions_append_only BEFORE UPDATE OR DELETE ON public.desk_aid_decisions FOR EACH ROW EXECUTE FUNCTION public.desk_aid_decisions_append_only();
REVOKE ALL ON FUNCTION public.desk_aid_decisions_append_only() FROM PUBLIC, anon, authenticated;

-- One step of a beneficiary's aid, re-checked under lock: dossier not opened yet, state machine,
-- four-eyes (the proposer never validates) and, for a validation, the campaign's places and budget.
CREATE OR REPLACE FUNCTION public.desk_aid_step(_census uuid, _action text, _actor uuid, _answers jsonb, _covered integer, _note text, _version text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _c record; _campaign record; _last record; _aid jsonb; _places bigint; _budget bigint; _amount integer;
BEGIN
  SELECT id, application_id, campaign_id, dossier_id INTO _c FROM public.desk_census WHERE id = _census FOR UPDATE;
  IF _c.id IS NULL THEN RETURN 'NOT_FOUND'; END IF;
  IF _c.dossier_id IS NOT NULL THEN RETURN 'OPENED'; END IF;
  IF _c.campaign_id IS NULL THEN RETURN 'NO_CAMPAIGN'; END IF;
  SELECT id, details, active INTO _campaign FROM public.desk_units WHERE id = _c.campaign_id AND application_id = _c.application_id FOR UPDATE;
  _aid := _campaign.details -> 'aid';
  IF _aid IS NULL OR coalesce(_aid ->> 'mode', 'NONE') = 'NONE' THEN RETURN 'NO_AID'; END IF;
  SELECT action, actor_user_id, covered_amount INTO _last FROM public.desk_aid_decisions WHERE census_id = _census ORDER BY seq DESC LIMIT 1;
  _amount := 0;
  IF _action = 'PROPOSED' THEN
    IF NOT _campaign.active THEN RETURN 'ARCHIVED'; END IF;
    IF _last.action IN ('PROPOSED', 'VALIDATED') THEN RETURN 'STATE'; END IF;
    _amount := greatest(0, least(coalesce(_covered, 0), 5000000));
  ELSIF _action IN ('VALIDATED', 'REJECTED') THEN
    IF _last.action IS DISTINCT FROM 'PROPOSED' THEN RETURN 'STATE'; END IF;
    IF _last.actor_user_id = _actor THEN RETURN 'SAME_PERSON'; END IF;
    IF _action = 'VALIDATED' THEN
      _amount := _last.covered_amount;
      WITH latest AS (
        SELECT DISTINCT ON (census_id) census_id, action, covered_amount FROM public.desk_aid_decisions
         WHERE campaign_id = _c.campaign_id ORDER BY census_id, seq DESC
      ) SELECT count(*), coalesce(sum(covered_amount), 0) INTO _places, _budget FROM latest WHERE action = 'VALIDATED';
      IF _places + 1 > coalesce((_aid ->> 'places')::bigint, 0) THEN RETURN 'NO_PLACE'; END IF;
      IF _budget + _amount > coalesce((_aid ->> 'budget')::bigint, 0) THEN RETURN 'NO_BUDGET'; END IF;
    END IF;
  ELSIF _action = 'WITHDRAWN' THEN
    IF _last.action IS NULL OR _last.action NOT IN ('PROPOSED', 'VALIDATED') THEN RETURN 'STATE'; END IF;
  ELSE
    RETURN 'STATE';
  END IF;
  INSERT INTO public.desk_aid_decisions (application_id, census_id, campaign_id, action, answers, covered_amount, policy, policy_version, actor_user_id, note)
  VALUES (_c.application_id, _census, _c.campaign_id, _action, CASE WHEN _action = 'PROPOSED' THEN coalesce(_answers, '{}'::jsonb) ELSE '{}'::jsonb END,
          _amount, _aid, coalesce(_version, ''), _actor, nullif(left(coalesce(_note, ''), 500), ''));
  RETURN 'OK';
END $$;
REVOKE ALL ON FUNCTION public.desk_aid_step(uuid, text, uuid, jsonb, integer, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.desk_aid_step(uuid, text, uuid, jsonb, integer, text, text) TO service_role;