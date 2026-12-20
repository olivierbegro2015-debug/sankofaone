-- Essai de restauration (cahier cybersécurité C12.04) : contrôles à lancer SUR LA COPIE restaurée, jamais sur la base
-- du site. Lecture seule, sauf les deux essais de modification du bloc final, qui doivent être refusés et sont annulés.
-- Comparer le résultat au relevé témoin (Fichiers : cahiers-19dec/releve-temoin-restauration-…).
\echo '== Repères généraux =='
select (select count(*) from auth.users) as comptes,
       (select count(*) from storage.objects) as fichiers,
       (select max(seq) from public.audit) as dernier_numero_journal,
       (select hash from public.audit order by seq desc limit 1) as empreinte_journal,
       (select count(*) from pg_policies where schemaname = 'public') as regles_acces,
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public') as fonctions,
       (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal) as declencheurs;

\echo '== Lignes par table (tables non vides) =='
-- Une requête par table, pour que la copie n'ait besoin d'aucune fonction particulière.
select string_agg(format('select %L as t, count(*) as n from public.%I', tablename, tablename), ' union all ' order by tablename) as counts
from pg_tables where schemaname = 'public' \gset
select t as table_name, n as lignes from (:counts) x where n > 0 order by t;

\echo '== Chaîne du journal : chaque ligne doit citer l''empreinte de la précédente (0 rupture attendue) =='
select count(*) as ruptures from (
  select previous_hash, lag(hash) over (partition by business_id order by seq) as attendu from public.audit
) a where attendu is not null and previous_hash <> attendu;

\echo '== Le journal et les documents doivent refuser toute modification (deux erreurs attendues) =='
begin;
savepoint s1;
update public.audit set action = action where seq = (select max(seq) from public.audit);
rollback to s1;
update public.documents set name = name where id = (select id from public.documents limit 1);
rollback;
