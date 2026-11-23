CREATE TABLE public.regional_correspondents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country text NOT NULL DEFAULT 'CI' CHECK (country = 'CI'),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  city_label text NOT NULL CHECK (char_length(city_label) BETWEEN 2 AND 80),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 160),
  phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 40),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','VALIDATED','SUSPENDED')),
  created_by uuid NOT NULL,
  validated_by uuid,
  validated_at timestamptz,
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.regional_correspondents TO service_role;
ALTER TABLE public.regional_correspondents ENABLE ROW LEVEL SECURITY;
CREATE INDEX regional_correspondents_city ON public.regional_correspondents (city);
CREATE TRIGGER regional_correspondents_no_delete BEFORE DELETE ON public.regional_correspondents FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE public.regional_deposit_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  record_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('QUOTE','AMENDMENT')),
  parent_id uuid REFERENCES public.regional_deposit_quotes(id),
  pack text CHECK (pack IN ('P1','P2','P3')),
  extra_trips integer NOT NULL DEFAULT 0 CHECK (extra_trips BETWEEN 0 AND 20),
  base_fcfa integer NOT NULL DEFAULT 0 CHECK (base_fcfa >= 0),
  supplement_fcfa integer NOT NULL DEFAULT 0 CHECK (supplement_fcfa >= 0),
  extra_fcfa integer NOT NULL DEFAULT 0 CHECK (extra_fcfa >= 0),
  sankofa_total_fcfa integer NOT NULL CHECK (sankofa_total_fcfa >= 0),
  disbursements jsonb NOT NULL DEFAULT '[]'::jsonb,
  official_fees jsonb NOT NULL DEFAULT '[]'::jsonb,
  city text NOT NULL DEFAULT '',
  correspondent_id uuid REFERENCES public.regional_correspondents(id),
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SENT','ACCEPTED','DECLINED','CANCELLED')),
  created_by uuid NOT NULL,
  sent_at timestamptz,
  decided_at timestamptz,
  decided_by uuid,
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'QUOTE' AND pack IS NOT NULL AND parent_id IS NULL) OR (kind = 'AMENDMENT' AND pack IS NULL AND parent_id IS NOT NULL AND extra_trips > 0))
);
GRANT ALL ON public.regional_deposit_quotes TO service_role;
ALTER TABLE public.regional_deposit_quotes ENABLE ROW LEVEL SECURITY;
CREATE INDEX regional_deposit_quotes_record ON public.regional_deposit_quotes (record_id);
CREATE UNIQUE INDEX regional_deposit_one_active_quote ON public.regional_deposit_quotes (record_id) WHERE kind = 'QUOTE' AND status IN ('DRAFT','SENT','ACCEPTED');
CREATE TRIGGER regional_deposit_quotes_no_delete BEFORE DELETE ON public.regional_deposit_quotes FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE public.regional_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.regional_deposit_quotes(id),
  record_id uuid NOT NULL,
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  kind text NOT NULL CHECK (kind IN ('DEPOT','RETRAIT','COMPLEMENT')),
  correspondent_id uuid NOT NULL REFERENCES public.regional_correspondents(id),
  cap_fcfa integer NOT NULL CHECK (cap_fcfa BETWEEN 0 AND 100000),
  spent_fcfa integer CHECK (spent_fcfa IS NULL OR spent_fcfa >= 0),
  status text NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED','DONE','CANCELLED')),
  proof_reference text NOT NULL DEFAULT '' CHECK (char_length(proof_reference) <= 160),
  done_at timestamptz,
  created_by uuid NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.regional_missions TO service_role;
ALTER TABLE public.regional_missions ENABLE ROW LEVEL SECURITY;
CREATE INDEX regional_missions_record ON public.regional_missions (record_id);
CREATE TRIGGER regional_missions_no_delete BEFORE DELETE ON public.regional_missions FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE public.regional_deposit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid,
  business_id uuid,
  entity text NOT NULL CHECK (entity IN ('QUOTE','MISSION','CUSTODY','CORRESPONDENT')),
  entity_id uuid,
  action text NOT NULL CHECK (char_length(action) <= 60),
  actor_id uuid NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.regional_deposit_events TO service_role;
ALTER TABLE public.regional_deposit_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX regional_deposit_events_record ON public.regional_deposit_events (record_id, created_at);
CREATE TRIGGER regional_deposit_events_immutable BEFORE UPDATE OR DELETE ON public.regional_deposit_events FOR EACH ROW EXECUTE FUNCTION public.block_change();