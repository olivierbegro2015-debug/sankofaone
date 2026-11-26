CREATE TABLE public.whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wa_id text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('in','out')),
  author text NOT NULL CHECK (author IN ('client','djeli','advisor','system')),
  author_user_id uuid,
  kind text NOT NULL DEFAULT 'text',
  body text NOT NULL DEFAULT '',
  meta_message_id text UNIQUE,
  status text NOT NULL DEFAULT 'received',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX whatsapp_messages_wa_created ON public.whatsapp_messages (wa_id, created_at DESC);
CREATE INDEX whatsapp_messages_created ON public.whatsapp_messages (created_at);
GRANT ALL ON public.whatsapp_messages TO service_role;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_contacts ADD COLUMN IF NOT EXISTS closed_at timestamptz, ADD COLUMN IF NOT EXISTS handoff_by uuid;