CREATE TABLE public.pnri_transition_saves (
  user_id uuid PRIMARY KEY,
  country text NOT NULL DEFAULT 'CI' CHECK (country = 'CI'),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pnri_transition_saves TO authenticated;
GRANT ALL ON public.pnri_transition_saves TO service_role;
ALTER TABLE public.pnri_transition_saves ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own transition saves readable" ON public.pnri_transition_saves FOR SELECT TO authenticated USING (auth.uid() = user_id);