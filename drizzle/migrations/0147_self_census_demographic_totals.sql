CREATE FUNCTION public.self_census_demographic_totals() RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
WITH r AS (SELECT consent_demographics, sex, age_band FROM public.informal_self_census WHERE country='CI')
SELECT jsonb_build_object(
 'consented', (SELECT count(*) FROM r WHERE consent_demographics),
 'bySex', (SELECT jsonb_agg(jsonb_build_array(c.label, (SELECT count(*) FROM r WHERE consent_demographics AND sex=c.code)) ORDER BY c.n) FROM (VALUES (1,'FEMALE','Femme'),(2,'MALE','Homme'),(3,'OTHER','Autre')) AS c(n,code,label)),
 'byAge', (SELECT jsonb_agg(jsonb_build_array(c.label, (SELECT count(*) FROM r WHERE consent_demographics AND age_band=c.code)) ORDER BY c.n) FROM (VALUES (1,'LT18','Moins de 18 ans'),(2,'A18_24','18 à 24 ans'),(3,'A25_34','25 à 34 ans'),(4,'A35_44','35 à 44 ans'),(5,'A45_59','45 à 59 ans'),(6,'A60_PLUS','60 ans et plus')) AS c(n,code,label)),
 'sexUnanswered', (SELECT count(*) FROM r WHERE NOT consent_demographics OR sex IS NULL),
 'ageUnanswered', (SELECT count(*) FROM r WHERE NOT consent_demographics OR age_band IS NULL)
);
$$;
REVOKE ALL ON FUNCTION public.self_census_demographic_totals() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.self_census_demographic_totals() TO service_role;