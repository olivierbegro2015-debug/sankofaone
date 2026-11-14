ALTER TABLE public.partner_applications DROP CONSTRAINT partner_applications_profession_check;
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_applications_profession_check CHECK (profession IN ('notaire','avocat','conseiller_juridique','commissaire_justice','expert_comptable','cabinet_gestion','marketplace','courtier_assurance','banque','agence_voyage','fenacci','ucci'));

CREATE TABLE public.travel_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL,
  requested_by_name text NOT NULL DEFAULT '',
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  origin text NOT NULL CHECK (char_length(origin) BETWEEN 2 AND 80),
  destination text NOT NULL CHECK (char_length(destination) BETWEEN 2 AND 80),
  depart_date date NOT NULL,
  return_date date CHECK (return_date IS NULL OR return_date >= depart_date),
  travelers integer NOT NULL CHECK (travelers BETWEEN 1 AND 9),
  traveler_names text NOT NULL CHECK (char_length(traveler_names) BETWEEN 2 AND 500),
  cabin text NOT NULL CHECK (cabin IN ('ECONOMY','PREMIUM_ECONOMY','BUSINESS','FIRST')),
  flexible boolean NOT NULL DEFAULT false,
  purpose text NOT NULL CHECK (char_length(purpose) BETWEEN 5 AND 500),
  status text NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','QUOTED','ACCEPTED','TICKETED','CANCELLED')),
  agency_user_id uuid,
  agency_name text,
  quote_amount bigint CHECK (quote_amount IS NULL OR quote_amount BETWEEN 1 AND 1000000000000),
  quote_currency text CHECK (quote_currency IS NULL OR quote_currency ~ '^[A-Z]{3}$'),
  quote_note text CHECK (quote_note IS NULL OR char_length(quote_note) <= 1000),
  quote_valid_until date,
  ticket_reference text CHECK (ticket_reference IS NULL OR char_length(ticket_reference) BETWEEN 2 AND 40),
  revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
  CHECK (status = 'REQUESTED' OR status = 'CANCELLED' OR (agency_user_id IS NOT NULL AND quote_amount IS NOT NULL AND quote_currency IS NOT NULL AND quote_valid_until IS NOT NULL)),
  CHECK (status <> 'TICKETED' OR ticket_reference IS NOT NULL)
);
GRANT ALL ON public.travel_requests TO service_role;
ALTER TABLE public.travel_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX travel_requests_business_idx ON public.travel_requests (business_id, created_at DESC);
CREATE INDEX travel_requests_queue_idx ON public.travel_requests (country, status, created_at);
CREATE INDEX travel_requests_agency_idx ON public.travel_requests (agency_user_id, updated_at DESC);
CREATE TRIGGER travel_requests_no_delete BEFORE DELETE ON public.travel_requests FOR EACH ROW WHEN (pg_trigger_depth() = 0 AND current_setting('app.cascade', true) IS NULL) EXECUTE FUNCTION public.block_change();
COMMENT ON TABLE public.travel_requests IS 'Mission flight requests: owner asks, approved travel agency of the same country quotes and tickets. Written only by the engine.';