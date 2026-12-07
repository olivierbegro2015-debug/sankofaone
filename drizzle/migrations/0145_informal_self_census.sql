CREATE TABLE public.informal_self_census (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  wa_id text,
  country text NOT NULL DEFAULT 'CI',
  channel text NOT NULL DEFAULT 'WEB',
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  orientation jsonb NOT NULL DEFAULT '{}'::jsonb,
  commune text NOT NULL DEFAULT '',
  consent_info boolean NOT NULL DEFAULT false,
  consent_reminders boolean NOT NULL DEFAULT false,
  consent_share boolean NOT NULL DEFAULT false,
  info_version text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'SELF_DECLARED',
  reminders_sent integer NOT NULL DEFAULT 0,
  last_reminder_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT informal_self_census_owner CHECK (user_id IS NOT NULL OR wa_id IS NOT NULL),
  CONSTRAINT informal_self_census_country CHECK (country = 'CI'),
  CONSTRAINT informal_self_census_channel CHECK (channel IN ('WEB','WHATSAPP')),
  CONSTRAINT informal_self_census_status CHECK (status IN ('SELF_DECLARED','DESK_CONFIRMED','STARTED_FORMALIZATION'))
);
CREATE UNIQUE INDEX informal_self_census_user ON public.informal_self_census(user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX informal_self_census_wa ON public.informal_self_census(wa_id) WHERE wa_id IS NOT NULL AND user_id IS NULL;
GRANT SELECT ON public.informal_self_census TO authenticated;
GRANT ALL ON public.informal_self_census TO service_role;
ALTER TABLE public.informal_self_census ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own self census readable" ON public.informal_self_census FOR SELECT TO authenticated USING (auth.uid() = user_id);