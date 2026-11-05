CREATE TABLE public.partner_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  profession text NOT NULL CHECK (profession IN ('notaire','avocat','conseiller_juridique','commissaire_justice','expert_comptable','cabinet_gestion','marketplace','courtier_assurance')),
  organization text NOT NULL CHECK (char_length(organization) BETWEEN 2 AND 160),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  registration_number text NOT NULL CHECK (char_length(registration_number) BETWEEN 2 AND 80),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 6 AND 30),
  message text CHECK (message IS NULL OR char_length(message) <= 1000),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.partner_applications TO authenticated;
GRANT ALL ON public.partner_applications TO service_role;
ALTER TABLE public.partner_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Partners read own application" ON public.partner_applications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins read applications" ON public.partner_applications FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));