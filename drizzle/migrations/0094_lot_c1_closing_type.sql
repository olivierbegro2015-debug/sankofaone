ALTER TABLE public.corporate_change_requests DROP CONSTRAINT corporate_change_requests_change_type_check;
ALTER TABLE public.corporate_change_requests ADD CONSTRAINT corporate_change_requests_change_type_check
  CHECK (change_type IN ('SIEGE','GERANT','CAPITAL','CESSION','NOM','ACTIVITE','REDUCTION','DISSOLUTION','CLOTURE'));
ALTER TABLE public.act_template_validations DROP CONSTRAINT act_template_validations_change_type_check;
ALTER TABLE public.act_template_validations ADD CONSTRAINT act_template_validations_change_type_check
  CHECK (change_type IN ('SIEGE','GERANT','CAPITAL','CESSION','NOM','ACTIVITE','REDUCTION','DISSOLUTION','CLOTURE'));