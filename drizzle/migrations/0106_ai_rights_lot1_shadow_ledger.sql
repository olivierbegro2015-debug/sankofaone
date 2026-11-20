-- Cahier IA lot 1 : droits IA par dossier / entreprise, en MODE OBSERVATION (on compte, on ne bloque personne).
CREATE TABLE public.ai_entitlement_ledger (
  id bigserial PRIMARY KEY,
  request_id text NOT NULL UNIQUE CHECK (length(request_id) BETWEEN 8 AND 120),
  user_id uuid NOT NULL,
  business_id uuid,
  wallet_kind text NOT NULL CHECK (wallet_kind IN ('DISCOVERY','DOSSIER','TPE','PME','UNRESOLVED')),
  wallet_key text NOT NULL CHECK (length(wallet_key) BETWEEN 3 AND 160),
  category text NOT NULL CHECK (category IN ('text','pieces','contract','voice','translate')),
  feature text NOT NULL,
  units integer NOT NULL DEFAULT 1 CHECK (units > 0),
  quota integer NOT NULL CHECK (quota >= 0),
  used_before integer NOT NULL CHECK (used_before >= 0),
  would_block boolean NOT NULL,
  mode text NOT NULL DEFAULT 'SHADOW' CHECK (mode IN ('SHADOW')),
  policy_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_entitlement_ledger_wallet_idx ON public.ai_entitlement_ledger (wallet_key, category);
CREATE INDEX ai_entitlement_ledger_created_idx ON public.ai_entitlement_ledger (created_at DESC);
COMMENT ON TABLE public.ai_entitlement_ledger IS 'Cahier IA lot 1 : consommation IA observée par portefeuille (dossier, entreprise, découverte). Ajout seulement ; aucun blocage en mode SHADOW.';

-- Service seulement : aucun droit pour anon / authenticated (la console admin viendra au lot 3).
REVOKE ALL ON public.ai_entitlement_ledger FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_entitlement_ledger TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.ai_entitlement_ledger_id_seq TO service_role;
ALTER TABLE public.ai_entitlement_ledger ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.ai_entitlement_ledger_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN RAISE EXCEPTION 'Le journal des droits IA ne se modifie pas.'; END $$;
CREATE TRIGGER ai_entitlement_ledger_no_change BEFORE UPDATE OR DELETE ON public.ai_entitlement_ledger
  FOR EACH ROW EXECUTE FUNCTION public.ai_entitlement_ledger_append_only();

-- Enregistrement atomique et idempotent : même request_id = une seule ligne ; verrou par portefeuille et catégorie.
CREATE OR REPLACE FUNCTION public.record_ai_entitlement(
  _request_id text, _user_id uuid, _business_id uuid, _wallet_kind text, _wallet_key text,
  _category text, _feature text, _units integer, _quota integer, _policy_version text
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
  INSERT INTO public.ai_entitlement_ledger (request_id, user_id, business_id, wallet_kind, wallet_key, category, feature, units, quota, used_before, would_block, policy_version)
  VALUES (_request_id, _user_id, _business_id, _wallet_kind, _wallet_key, _category, _feature, _units, _quota, used, _wallet_kind <> 'UNRESOLVED' AND used + _units > _quota, _policy_version)
  ON CONFLICT (request_id) DO NOTHING;
  IF NOT FOUND THEN
    SELECT * INTO existing FROM public.ai_entitlement_ledger WHERE request_id = _request_id;
    RETURN jsonb_build_object('duplicate', true, 'used', existing.used_before + existing.units, 'quota', existing.quota, 'would_block', existing.would_block);
  END IF;
  RETURN jsonb_build_object('duplicate', false, 'used', used + _units, 'quota', _quota, 'would_block', _wallet_kind <> 'UNRESOLVED' AND used + _units > _quota);
END $$;
REVOKE ALL ON FUNCTION public.record_ai_entitlement(text, uuid, uuid, text, text, text, text, integer, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_ai_entitlement(text, uuid, uuid, text, text, text, text, integer, integer, text) TO service_role;