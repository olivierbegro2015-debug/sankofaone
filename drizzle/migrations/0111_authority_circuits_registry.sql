CREATE TABLE public.authority_circuits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country text NOT NULL CHECK (char_length(country) = 2),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  city_label text NOT NULL CHECK (char_length(city_label) BETWEEN 2 AND 80),
  route_kind text NOT NULL CHECK (route_kind IN ('ONE_STOP','REGISTRY_COURT')),
  authority text NOT NULL CHECK (char_length(authority) BETWEEN 3 AND 160),
  office text NOT NULL DEFAULT '',
  court text NOT NULL DEFAULT '',
  procedures text[] NOT NULL DEFAULT ARRAY['CREATION']::text[],
  status text NOT NULL DEFAULT 'NEEDS_CONFIRMATION' CHECK (status IN ('AVAILABLE_VALIDATED','NEEDS_CONFIRMATION','UNAVAILABLE','LEGALLY_INAPPLICABLE')),
  source_url text NOT NULL DEFAULT '',
  legal_basis text NOT NULL DEFAULT '',
  checked_on date,
  review_before date,
  note text NOT NULL DEFAULT '',
  created_by uuid NOT NULL,
  updated_by uuid NOT NULL,
  validated_by uuid,
  validated_at timestamptz,
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country, city, route_kind, authority, office)
);
GRANT ALL ON public.authority_circuits TO service_role;
ALTER TABLE public.authority_circuits ENABLE ROW LEVEL SECURITY;
CREATE INDEX authority_circuits_country_city ON public.authority_circuits (country, city);

CREATE TABLE public.authority_circuit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circuit_id uuid NOT NULL REFERENCES public.authority_circuits(id),
  action text NOT NULL,
  actor_id uuid NOT NULL,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.authority_circuit_events TO service_role;
ALTER TABLE public.authority_circuit_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX authority_circuit_events_circuit ON public.authority_circuit_events (circuit_id, created_at);
CREATE TRIGGER authority_circuit_events_immutable BEFORE UPDATE OR DELETE ON public.authority_circuit_events FOR EACH ROW EXECUTE FUNCTION public.block_change();
CREATE TRIGGER authority_circuits_no_delete BEFORE DELETE ON public.authority_circuits FOR EACH ROW EXECUTE FUNCTION public.block_change();