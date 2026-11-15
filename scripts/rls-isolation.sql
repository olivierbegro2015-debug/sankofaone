-- V6.3 C-03 — database access isolation check (RLS), run against the real database.
-- Read-only: it only switches role and claims inside one transaction and always ends with
-- RAISE EXCEPTION, so nothing is kept. The exception message is the report:
--   "RLS_OK ..." = no cross-tenant row visible; "RLS_FAIL ..." lists every leak.
-- Checks: (1) anon has no right on any public table; (2) a signed-in account with no business sees no row anywhere;
-- (3) for real non-admin accounts without an active second factor, no row of another business, user or partner is visible,
-- with a positive control (each probe must see its own memberships).
DO $rls$
DECLARE
  t record; u record; n bigint; own uuid[]; v text[] := '{}'; probes int := 0; tables int := 0;
  ghost uuid := gen_random_uuid(); cond text; has_biz boolean; has_user boolean; has_partner boolean;
BEGIN
  FOR t IN SELECT c.oid, c.relname FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace WHERE s.nspname = 'public' AND c.relkind IN ('r','p') AND c.relname NOT LIKE '\_\_%' LOOP
    IF has_table_privilege('anon', t.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') THEN v := v || ('anon has rights on ' || t.relname); END IF;
  END LOOP;

  -- (2) signed-in account that belongs to nothing
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ghost, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  FOR t IN SELECT c.oid, c.relname FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace WHERE s.nspname = 'public' AND c.relkind IN ('r','p') AND c.relname NOT LIKE '\_\_%' AND has_table_privilege('authenticated', c.oid, 'SELECT') LOOP
    tables := tables + 1;
    EXECUTE format('SELECT count(*) FROM public.%I', t.relname) INTO n;
    IF n > 0 THEN v := v || format('account without business sees %s rows of %s', n, t.relname); END IF;
  END LOOP;
  EXECUTE 'RESET ROLE';

  -- (3) real accounts
  FOR u IN SELECT DISTINCT m.user_id FROM public.memberships m
           WHERE NOT public.has_role(m.user_id, 'admin')
             AND NOT EXISTS (SELECT 1 FROM public.auth_factors f WHERE f.user_id = m.user_id AND f.kind = 'whatsapp' AND f.status = 'active')
             AND NOT EXISTS (SELECT 1 FROM public.sms_second_factors f WHERE f.user_id = m.user_id AND f.enabled)
           LIMIT 12 LOOP
    probes := probes + 1;
    SELECT array_agg(business_id) INTO own FROM public.memberships WHERE user_id = u.user_id;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', u.user_id, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    EXECUTE 'SELECT count(*) FROM public.memberships' INTO n;
    IF n = 0 THEN v := v || format('positive control failed for probe %s', probes); END IF;
    FOR t IN SELECT c.oid, c.relname FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace WHERE s.nspname = 'public' AND c.relkind IN ('r','p') AND c.relname NOT LIKE '\_\_%' AND has_table_privilege('authenticated', c.oid, 'SELECT') LOOP
      SELECT bool_or(column_name = 'business_id'), bool_or(column_name = 'user_id'), bool_or(column_name = 'partner_user_id')
        INTO has_biz, has_user, has_partner FROM information_schema.columns WHERE table_schema = 'public' AND table_name = t.relname;
      cond := CASE
        WHEN t.relname = 'businesses' THEN 'NOT (id = ANY($1))'
        WHEN t.relname = 'profiles' THEN 'id <> $2'
        WHEN t.relname = 'referrals' THEN '$2 NOT IN (referrer_id, referred_id)'
        WHEN t.relname = 'signature_signers' THEN 'NOT EXISTS (SELECT 1 FROM public.signature_requests r WHERE r.id = request_id AND r.business_id = ANY($1))'
        WHEN has_biz AND has_partner THEN 'NOT (business_id = ANY($1)) AND partner_user_id IS DISTINCT FROM $2'
        WHEN has_biz THEN 'business_id IS NULL OR NOT (business_id = ANY($1))'
        WHEN has_partner THEN 'partner_user_id IS DISTINCT FROM $2'
        WHEN has_user THEN 'user_id IS DISTINCT FROM $2'
        ELSE 'true' END;
      EXECUTE format('SELECT count(*) FROM public.%I WHERE %s', t.relname, cond) INTO n USING own, u.user_id;
      IF n > 0 THEN v := v || format('probe %s sees %s foreign rows of %s', probes, n, t.relname); END IF;
    END LOOP;
    EXECUTE 'RESET ROLE';
  END LOOP;

  IF probes = 0 THEN v := v || 'no probe account available'::text; END IF;
  IF array_length(v, 1) IS NULL THEN
    RAISE EXCEPTION 'RLS_OK tables=% probes=% (rolled back, nothing kept)', tables, probes;
  ELSE
    RAISE EXCEPTION 'RLS_FAIL tables=% probes=% : %', tables, probes, array_to_string(v, ' | ');
  END IF;
END $rls$;
