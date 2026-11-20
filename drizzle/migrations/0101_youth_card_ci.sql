-- Carte Jeunes CIV : opérateur partenaire habilité, rattachement du bénéficiaire, journal, remise serveur (interrupteur coupé par défaut).
ALTER TABLE public.partner_applications DROP CONSTRAINT partner_applications_profession_check;
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_applications_profession_check CHECK (profession IN ('notaire','avocat','conseiller_juridique','cabinet_juridique_fiscal_comptable','commissaire_justice','expert_comptable','cabinet_gestion','marketplace','courtier_assurance','banque','agence_voyage','fenacci','ucci','gude_pme','cepici','administration','agence_pme','editeur_logiciel','services_numeriques','prestataire_confiance','fintech','carte_jeunes'));

CREATE TABLE public.youth_card_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  country text NOT NULL DEFAULT 'CI' CHECK (country = 'CI'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected','expired','suspended','revoked')),
  card_hash text NOT NULL CHECK (card_hash ~ '^[0-9a-f]{64}$'),
  card_last4 text NOT NULL CHECK (card_last4 ~ '^[0-9A-Z]{2,4}$'),
  provider text NOT NULL DEFAULT 'manual_business_pro' CHECK (provider IN ('manual_business_pro','official_api')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts BETWEEN 1 AND 20),
  verified_by uuid,
  verified_by_name text CHECK (char_length(verified_by_name) <= 160),
  verified_at timestamptz,
  verification_ref text CHECK (char_length(verification_ref) <= 80),
  valid_until date,
  note text CHECK (char_length(note) <= 500),
  revision integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX youth_card_links_one_active_card ON public.youth_card_links(card_hash) WHERE status IN ('pending','verified','suspended');
CREATE INDEX youth_card_links_status ON public.youth_card_links(status, requested_at);
GRANT SELECT ON public.youth_card_links TO authenticated;
GRANT ALL ON public.youth_card_links TO service_role;
ALTER TABLE public.youth_card_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own youth card link" ON public.youth_card_links FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.youth_card_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL,
  user_id uuid NOT NULL,
  action text NOT NULL CHECK (char_length(action) <= 40),
  from_status text,
  to_status text NOT NULL,
  actor_id uuid NOT NULL,
  actor_name text NOT NULL DEFAULT '' CHECK (char_length(actor_name) <= 160),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX youth_card_events_link ON public.youth_card_events(link_id, created_at DESC);
GRANT SELECT ON public.youth_card_events TO authenticated;
GRANT SELECT, INSERT ON public.youth_card_events TO service_role;
ALTER TABLE public.youth_card_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own youth card events" ON public.youth_card_events FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE OR REPLACE FUNCTION public.youth_card_events_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'youth card events are append-only'; END; $$;
CREATE TRIGGER youth_card_events_no_change BEFORE UPDATE OR DELETE ON public.youth_card_events FOR EACH ROW EXECUTE FUNCTION public.youth_card_events_immutable();

ALTER TABLE public.payments ADD COLUMN discount_source text CHECK (discount_source IN ('referral','youth_card'));

-- Prix serveur : remise Carte Jeunes (formalisation 25 % une fois, TPE/PME 20 % sur 3 mensualités) quand l'interrupteur
-- youth_card_discounts est allumé, bénéficiaire vérifié et valide, entreprise en Côte d'Ivoire. Jamais cumulée avec le parrainage.
CREATE OR REPLACE FUNCTION public.prepare_sankofa_payment(p_user uuid, p_product text, p_transaction text, p_business uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE base_amount integer; payable_amount integer; can_discount boolean; youth_ok boolean; youth_pct integer := 0; source text; result public.payments;
BEGIN
  base_amount := CASE p_product WHEN 'FORMALISATION' THEN 20000 WHEN 'TPE' THEN 5000 WHEN 'PME' THEN 15000 WHEN 'MODIFICATION' THEN 20000 ELSE NULL END;
  IF base_amount IS NULL THEN RAISE EXCEPTION 'invalid product'; END IF;
  IF p_business IS NULL OR NOT EXISTS (SELECT 1 FROM public.memberships WHERE user_id = p_user AND business_id = p_business AND role = 'OWNER') THEN
    RAISE EXCEPTION 'business not owned';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile missing'; END IF;
  youth_ok := EXISTS(SELECT 1 FROM public.feature_switches WHERE key = 'youth_card_discounts' AND enabled)
    AND EXISTS(SELECT 1 FROM public.youth_card_links WHERE user_id = p_user AND status = 'verified' AND (valid_until IS NULL OR valid_until >= current_date))
    AND EXISTS(SELECT 1 FROM public.businesses WHERE id = p_business AND country = 'CI');
  IF youth_ok AND p_product = 'FORMALISATION'
     AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id = p_user AND product = 'FORMALISATION' AND discount_source = 'youth_card' AND (status = 'PAID' OR (status = 'PENDING' AND created_at > now() - interval '1 hour'))) THEN
    youth_pct := 25;
  ELSIF youth_ok AND p_product IN ('TPE','PME')
     AND (SELECT count(*) FROM public.payments WHERE user_id = p_user AND product IN ('TPE','PME') AND discount_source = 'youth_card' AND status = 'PAID') < 3
     AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id = p_user AND product IN ('TPE','PME') AND discount_source = 'youth_card' AND status = 'PENDING' AND created_at > now() - interval '1 hour') THEN
    youth_pct := 20;
  END IF;
  can_discount := EXISTS(SELECT 1 FROM public.referrals WHERE referred_id=p_user AND status='PENDING')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND status='PAID')
    AND NOT EXISTS(SELECT 1 FROM public.payments WHERE user_id=p_user AND discount > 0 AND status IN ('PENDING','PAID'));
  IF youth_pct > 0 THEN
    payable_amount := base_amount * (100 - youth_pct) / 100; source := 'youth_card';
  ELSIF can_discount THEN
    payable_amount := base_amount * 9 / 10; source := 'referral';
  ELSE
    payable_amount := base_amount; source := NULL;
  END IF;
  INSERT INTO public.payments(user_id, business_id, product, amount, discount, discount_source, transaction_id)
    VALUES(p_user, p_business, p_product, payable_amount, base_amount-payable_amount, source, p_transaction) RETURNING * INTO result;
  RETURN jsonb_build_object('id', result.id, 'amount', result.amount, 'discount', result.discount, 'discountSource', result.discount_source);
END; $$;
REVOKE ALL ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_sankofa_payment(uuid, text, text, uuid) TO service_role;