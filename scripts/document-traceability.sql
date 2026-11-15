-- V6.3 C-04 — document ↔ dossier ↔ version traceability check on the real database (read-only SELECT).
-- Every count except job_outputs, links and formalisation_docs must be 0.
with j as (select id, business_id, record_id, state, unnest(document_ids) doc from document_generation_jobs)
select
 (select count(*) from j) job_outputs,
 (select count(*) from j where not exists (select 1 from documents d where d.id=j.doc)) outputs_missing_doc,
 (select count(*) from j where not exists (select 1 from record_documents l where l.document_id=j.doc and l.record_id=j.record_id)) outputs_not_linked,
 (select count(*) from j join documents d on d.id=j.doc where d.business_id<>j.business_id) outputs_other_business,
 (select count(*) from record_documents) links,
 (select count(*) from record_documents l join documents d on d.id=l.document_id where d.business_id<>l.business_id) links_cross_business,
 (select count(*) from record_documents l join records r on r.id=l.record_id where r.business_id<>l.business_id) links_record_other_business,
 (select count(*) from (select business_id, name, version from documents group by 1,2,3 having count(*)>1) x) duplicate_versions,
 (select count(*) from documents where category='Formalisation') formalisation_docs,
 (select count(*) from documents d where d.category='Formalisation' and not exists (select 1 from record_documents l where l.document_id=d.id)) formalisation_docs_unlinked;
