-- V6.2 P1-5. Retour arrière : ne plus utiliser claimed_until ni la table (aucune donnée existante modifiée).
ALTER TABLE public.whatsapp_events ADD COLUMN IF NOT EXISTS claimed_until timestamptz;

CREATE TABLE public.whatsapp_reply_outbox (
  message_id text PRIMARY KEY CHECK (char_length(message_id) BETWEEN 1 AND 200),
  wa_id text NOT NULL CHECK (wa_id ~ '^[0-9]{6,20}$'),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 4000),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENDING', 'SENT', 'FAILED', 'UNKNOWN', 'EXPIRED')),
  attempts integer NOT NULL DEFAULT 0,
  provider_message_id text,
  last_error text,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.whatsapp_reply_outbox TO service_role;
ALTER TABLE public.whatsapp_reply_outbox ENABLE ROW LEVEL SECURITY;
CREATE INDEX whatsapp_reply_outbox_due ON public.whatsapp_reply_outbox (next_attempt_at) WHERE status IN ('PENDING', 'FAILED');