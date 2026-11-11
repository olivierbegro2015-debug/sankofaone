-- V5.1 lot 2: partner batches (B2B2C), client follow-ups (J7/J30/J90), controlled export log.
CREATE TABLE public.partner_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_user_id uuid NOT NULL,
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  label text NOT NULL CHECK (char_length(label) BETWEEN 2 AND 120),
  billing text NOT NULL CHECK (billing IN ('PARTNER','ENTREPRENEUR')),
  convention_reference text CHECK (char_length(convention_reference) <= 120),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.partner_batches TO service_role;
ALTER TABLE public.partner_batches ENABLE ROW LEVEL SECURITY;
CREATE INDEX partner_batches_partner_idx ON public.partner_batches (partner_user_id, created_at DESC);

CREATE TABLE public.partner_batch_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.partner_batches(id),
  first_name text NOT NULL CHECK (char_length(first_name) BETWEEN 1 AND 80),
  activity text NOT NULL CHECK (char_length(activity) BETWEEN 2 AND 120),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  intent text NOT NULL CHECK (intent IN ('ALREADY_OPERATING','NEW_ACTIVITY','ALREADY_REGISTERED')),
  mandate_confirmed boolean NOT NULL CHECK (mandate_confirmed),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  user_id uuid,
  business_id uuid REFERENCES public.businesses(id),
  status text NOT NULL DEFAULT 'INVITED' CHECK (status IN ('INVITED','ACCEPTED','LINKED','CANCELLED')),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.partner_batch_items TO service_role;
ALTER TABLE public.partner_batch_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX partner_batch_items_batch_idx ON public.partner_batch_items (batch_id);
CREATE UNIQUE INDEX partner_batch_items_business_uidx ON public.partner_batch_items (business_id) WHERE business_id IS NOT NULL;

CREATE TABLE public.client_followups (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  milestone text NOT NULL CHECK (milestone IN ('D7','D30','D90')),
  active boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, milestone)
);
GRANT ALL ON public.client_followups TO service_role;
ALTER TABLE public.client_followups ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER client_followups_immutable BEFORE UPDATE OR DELETE ON public.client_followups FOR EACH ROW EXECUTE FUNCTION public.block_change();

CREATE TABLE public.admin_export_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('funnel','matrix')),
  scope text NOT NULL CHECK (char_length(scope) <= 400),
  row_count integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_export_log TO service_role;
ALTER TABLE public.admin_export_log ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER admin_export_log_immutable BEFORE UPDATE OR DELETE ON public.admin_export_log FOR EACH ROW EXECUTE FUNCTION public.block_change();