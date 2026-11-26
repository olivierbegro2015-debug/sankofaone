ALTER TABLE public.whatsapp_messages
  ADD COLUMN IF NOT EXISTS sha256 text,
  ADD COLUMN IF NOT EXISTS av_status text,
  ADD COLUMN IF NOT EXISTS av_checked_at timestamptz;