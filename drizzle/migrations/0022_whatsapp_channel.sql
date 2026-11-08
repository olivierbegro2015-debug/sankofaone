CREATE TABLE public.whatsapp_contacts (
  wa_id text PRIMARY KEY CHECK (wa_id ~ '^[0-9]{6,20}$'),
  user_id uuid,
  linked_at timestamptz,
  country text,
  step text NOT NULL DEFAULT 'menu',
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  handoff_at timestamptz,
  opted_out_at timestamptz,
  link_attempts integer NOT NULL DEFAULT 0,
  link_locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX whatsapp_contacts_one_per_user ON public.whatsapp_contacts (user_id) WHERE user_id IS NOT NULL;
GRANT SELECT ON public.whatsapp_contacts TO authenticated;
GRANT ALL ON public.whatsapp_contacts TO service_role;
ALTER TABLE public.whatsapp_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their linked WhatsApp contact" ON public.whatsapp_contacts FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins read WhatsApp contacts" ON public.whatsapp_contacts FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.whatsapp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('message', 'status', 'error')),
  external_id text NOT NULL CHECK (char_length(external_id) BETWEEN 1 AND 200),
  event_type text NOT NULL DEFAULT '',
  outcome text,
  error_code text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (kind, external_id)
);
CREATE INDEX whatsapp_events_pending ON public.whatsapp_events (received_at) WHERE processed_at IS NULL;
GRANT SELECT ON public.whatsapp_events TO authenticated;
GRANT ALL ON public.whatsapp_events TO service_role;
ALTER TABLE public.whatsapp_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read the WhatsApp technical log" ON public.whatsapp_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.whatsapp_link_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX whatsapp_link_codes_user ON public.whatsapp_link_codes (user_id);
GRANT ALL ON public.whatsapp_link_codes TO service_role;
ALTER TABLE public.whatsapp_link_codes ENABLE ROW LEVEL SECURITY;