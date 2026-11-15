ALTER TABLE public.desk_units DROP CONSTRAINT IF EXISTS desk_units_kind_check;
ALTER TABLE public.desk_units ADD CONSTRAINT desk_units_kind_check CHECK (kind = ANY (ARRAY['REGION'::text, 'SITE'::text, 'CAMPAIGN'::text, 'TEAM'::text, 'COHORT'::text]));
ALTER TABLE public.desk_agents ADD COLUMN team_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT;
ALTER TABLE public.desk_census ADD COLUMN cohort_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT;
CREATE INDEX desk_census_cohort ON public.desk_census (application_id, cohort_id) WHERE cohort_id IS NOT NULL;
ALTER TABLE public.desk_imports ADD COLUMN cohort_id uuid REFERENCES public.desk_units(id) ON DELETE RESTRICT;
ALTER TABLE public.desk_agent_events DROP CONSTRAINT IF EXISTS desk_agent_events_action_check;
ALTER TABLE public.desk_agent_events ADD CONSTRAINT desk_agent_events_action_check CHECK (action = ANY (ARRAY['INVITED'::text, 'ACCEPTED'::text, 'DECLINED'::text, 'CANCELLED'::text, 'REMOVED'::text, 'ROLE_CHANGED'::text, 'TEAM_CHANGED'::text]));