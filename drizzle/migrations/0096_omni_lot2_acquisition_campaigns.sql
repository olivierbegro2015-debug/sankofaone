-- Omnicanal lot 2 : liens et QR de campagne, attribution « première campagne, 30 jours ». Ajouts seulement.
CREATE TABLE public.acquisition_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z2-9]{8}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  channel text NOT NULL CHECK (channel IN ('AFFICHE','FLYER','RADIO','TELEVISION','PRESSE','RESEAU_SOCIAL','SALON','EVENEMENT','AUTRE')),
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revision integer NOT NULL DEFAULT 1
);
GRANT ALL ON public.acquisition_campaigns TO service_role;
ALTER TABLE public.acquisition_campaigns ENABLE ROW LEVEL SECURITY;
CREATE INDEX acquisition_campaigns_country_idx ON public.acquisition_campaigns (country, created_at DESC);

CREATE OR REPLACE FUNCTION public.acquisition_campaigns_no_delete() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Une campagne ne se supprime pas : coupe-la.';
END $$;
CREATE TRIGGER acquisition_campaigns_no_delete BEFORE DELETE ON public.acquisition_campaigns FOR EACH ROW EXECUTE FUNCTION public.acquisition_campaigns_no_delete();

CREATE TABLE public.acquisition_campaign_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.acquisition_campaigns(id),
  action text NOT NULL CHECK (action IN ('CREATED','DEACTIVATED','REACTIVATED')),
  actor uuid NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.acquisition_campaign_events TO service_role;
ALTER TABLE public.acquisition_campaign_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.campaign_attributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.acquisition_campaigns(id),
  user_id uuid NOT NULL UNIQUE,
  captured_at timestamptz NOT NULL,
  attributed_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.campaign_attributions TO service_role;
ALTER TABLE public.campaign_attributions ENABLE ROW LEVEL SECURITY;
CREATE INDEX campaign_attributions_campaign_idx ON public.campaign_attributions (campaign_id);

CREATE OR REPLACE FUNCTION public.acquisition_append_only() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Historique non modifiable.';
END $$;
CREATE TRIGGER acquisition_campaign_events_append_only BEFORE UPDATE OR DELETE ON public.acquisition_campaign_events FOR EACH ROW EXECUTE FUNCTION public.acquisition_append_only();
CREATE TRIGGER campaign_attributions_append_only BEFORE UPDATE OR DELETE ON public.campaign_attributions FOR EACH ROW EXECUTE FUNCTION public.acquisition_append_only();
