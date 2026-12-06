CREATE TABLE public.whatsapp_pins (
  user_id uuid PRIMARY KEY,
  pin_hash text NOT NULL,
  salt text NOT NULL,
  failed_count integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.whatsapp_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whatsapp_pins FROM anon, authenticated;
GRANT ALL ON public.whatsapp_pins TO service_role;