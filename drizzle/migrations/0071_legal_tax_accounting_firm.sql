-- New partner profession « Cabinet juridique, fiscal et comptable » (additive: every existing value stays allowed),
-- allowed for expert appointments too, and Legalis Africa's two founder accesses corrected to it (owner's request).
-- Rollback: UPDATE the two Legalis Africa rows back to 'conseiller_juridique', then re-create both constraints with the lists of 0070 / 0018.
ALTER TABLE public.partner_applications DROP CONSTRAINT IF EXISTS partner_applications_profession_check;
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_applications_profession_check CHECK (profession IN ('notaire','avocat','conseiller_juridique','cabinet_juridique_fiscal_comptable','commissaire_justice','expert_comptable','cabinet_gestion','marketplace','courtier_assurance','banque','agence_voyage','fenacci','ucci','gude_pme','administration','agence_pme','editeur_logiciel','services_numeriques','prestataire_confiance','fintech'));
ALTER TABLE public.expert_appointments DROP CONSTRAINT IF EXISTS expert_appointments_profession_check;
ALTER TABLE public.expert_appointments ADD CONSTRAINT expert_appointments_profession_check CHECK (profession IN ('notaire','avocat','conseiller_juridique','cabinet_juridique_fiscal_comptable','commissaire_justice','expert_comptable','cabinet_gestion','courtier_assurance'));
UPDATE public.partner_applications SET profession = 'cabinet_juridique_fiscal_comptable'
  WHERE organization = 'Legalis Africa' AND profession = 'conseiller_juridique'
    AND user_id IN ('5d1337c0-4d02-43a3-b4a0-f66dd87c88f0', 'cf8afd38-cc7d-4b76-8245-05fe9f93bf87');
