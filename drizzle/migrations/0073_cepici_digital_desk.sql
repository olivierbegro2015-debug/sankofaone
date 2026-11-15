-- CEPICI joins the Ivorian digital desk next to GUDE-PME (owner's choice). Additive.
-- Rollback: re-create the constraint with the 0071 list and agency_desk_role with ('gude_pme','agence_pme').
ALTER TABLE public.partner_applications DROP CONSTRAINT IF EXISTS partner_applications_profession_check;
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_applications_profession_check CHECK (profession IN ('notaire','avocat','conseiller_juridique','cabinet_juridique_fiscal_comptable','commissaire_justice','expert_comptable','cabinet_gestion','marketplace','courtier_assurance','banque','agence_voyage','fenacci','ucci','gude_pme','cepici','administration','agence_pme','editeur_logiciel','services_numeriques','prestataire_confiance','fintech'));
CREATE OR REPLACE FUNCTION public.agency_desk_role(_user uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.partner_applications WHERE user_id = _user AND status = 'APPROVED' AND profession IN ('gude_pme', 'cepici', 'agence_pme')) THEN 'HEAD'
    WHEN EXISTS (SELECT 1 FROM public.desk_agents WHERE user_id = _user AND active) THEN 'AGENT'
  END
$function$;