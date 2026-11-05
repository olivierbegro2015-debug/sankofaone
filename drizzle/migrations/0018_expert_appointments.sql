CREATE TABLE public.expert_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL,
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  profession text NOT NULL CHECK (profession IN ('notaire','avocat','conseiller_juridique','commissaire_justice','expert_comptable','cabinet_gestion','courtier_assurance')),
  topic text NOT NULL CHECK (char_length(topic) BETWEEN 5 AND 1000),
  mode text NOT NULL CHECK (mode IN ('visio','telephone','presentiel')),
  preferred_slots jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','CONFIRMED','CANCELLED','DONE')),
  partner_user_id uuid,
  scheduled_at timestamptz,
  fee_fcfa integer CHECK (fee_fcfa IS NULL OR fee_fcfa BETWEEN 0 AND 100000000),
  partner_note text CHECK (partner_note IS NULL OR char_length(partner_note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX expert_appointments_queue ON public.expert_appointments (country, profession, status);
GRANT SELECT ON public.expert_appointments TO authenticated;
GRANT ALL ON public.expert_appointments TO service_role;
ALTER TABLE public.expert_appointments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read business appointments" ON public.expert_appointments FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.memberships m WHERE m.business_id = expert_appointments.business_id AND m.user_id = auth.uid()));
CREATE POLICY "Assigned partner reads appointment" ON public.expert_appointments FOR SELECT TO authenticated USING (partner_user_id = auth.uid());