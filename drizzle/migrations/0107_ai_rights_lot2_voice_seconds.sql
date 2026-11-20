ALTER TABLE public.ai_entitlement_ledger
  ADD COLUMN unit text NOT NULL DEFAULT 'call' CHECK (unit IN ('call','second')),
  ADD COLUMN measure text NOT NULL DEFAULT 'COUNT' CHECK (measure IN ('COUNT','MEASURED','ESTIMATED'));
ALTER TABLE public.ai_entitlement_ledger ADD CONSTRAINT ai_ledger_voice_in_seconds CHECK ((category = 'voice') = (unit = 'second'));
COMMENT ON COLUMN public.ai_entitlement_ledger.unit IS 'call = un appel ; second = secondes de voix (lot 2).';
COMMENT ON COLUMN public.ai_entitlement_ledger.measure IS 'COUNT = appel compté ; MEASURED = durée lue dans le fichier audio ; ESTIMATED = durée estimée (audio illisible).';

CREATE OR REPLACE FUNCTION public.record_ai_entitlement_v2(
  _request_id text, _user_id uuid, _business_id uuid, _wallet_kind text, _wallet_key text,
  _category text, _feature text, _units integer, _quota integer, _policy_version text, _unit text, _measure text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE used integer; existing public.ai_entitlement_ledger;
BEGIN
  SELECT * INTO existing FROM public.ai_entitlement_ledger WHERE request_id = _request_id;
  IF FOUND THEN
    RETURN jsonb_build_object('duplicate', true, 'used', existing.used_before + existing.units, 'quota', existing.quota, 'would_block', existing.would_block);
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_wallet_key || '|' || _category));
  SELECT COALESCE(sum(units), 0) INTO used FROM public.ai_entitlement_ledger WHERE wallet_key = _wallet_key AND category = _category;
  INSERT INTO public.ai_entitlement_ledger (request_id, user_id, business_id, wallet_kind, wallet_key, category, feature, units, quota, used_before, would_block, policy_version, unit, measure)
  VALUES (_request_id, _user_id, _business_id, _wallet_kind, _wallet_key, _category, _feature, _units, _quota, used, _wallet_kind <> 'UNRESOLVED' AND used + _units > _quota, _policy_version, _unit, _measure)
  ON CONFLICT (request_id) DO NOTHING;
  IF NOT FOUND THEN
    SELECT * INTO existing FROM public.ai_entitlement_ledger WHERE request_id = _request_id;
    RETURN jsonb_build_object('duplicate', true, 'used', existing.used_before + existing.units, 'quota', existing.quota, 'would_block', existing.would_block);
  END IF;
  RETURN jsonb_build_object('duplicate', false, 'used', used + _units, 'quota', _quota, 'would_block', _wallet_kind <> 'UNRESOLVED' AND used + _units > _quota);
END $$;
REVOKE ALL ON FUNCTION public.record_ai_entitlement_v2(text, uuid, uuid, text, text, text, text, integer, integer, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_ai_entitlement_v2(text, uuid, uuid, text, text, text, text, integer, integer, text, text, text) TO service_role;