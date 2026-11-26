ALTER TABLE public.whatsapp_voice_messages DROP CONSTRAINT IF EXISTS whatsapp_voice_messages_status_check;
ALTER TABLE public.whatsapp_voice_messages ADD CONSTRAINT whatsapp_voice_messages_status_check CHECK (status = ANY (ARRAY['RECEIVED','TRANSCRIBING','TRANSCRIBED','FAILED','UNSUPPORTED']));
ALTER TABLE public.whatsapp_voice_messages ADD COLUMN IF NOT EXISTS failure_code text;