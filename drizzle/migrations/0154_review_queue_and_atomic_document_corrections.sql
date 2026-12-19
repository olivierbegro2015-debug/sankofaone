CREATE OR REPLACE FUNCTION public.queue_search_text(v text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$ SELECT lower(regexp_replace(normalize(coalesce(v,''), NFD), '[̀-ͯ]', '', 'g')) $$;
CREATE OR REPLACE FUNCTION public.sankofa_review_queue(p_global boolean, p_scope text[], p_country text, p_search text, p_term text, p_digits text, p_from date, p_to date, p_filter text, p_page integer, p_now timestamptz, p_supported text[]) RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
WITH base AS MATERIALIZED (
 SELECT r.id,r.kind,r.status,r.title,r.updated_at,r.business_id,r.data,b.country,
 CASE WHEN r.status='OFFICIAL_PROOF_RECORDED' THEN 'DONE'
 WHEN r.status IN ('DRAFT','INCOMPLETE') THEN 'INCOMPLETE'
 WHEN r.kind<>'formalizations' THEN 'STANDARD_CHECK'
 WHEN b.country IS NULL OR NOT (b.country=ANY(p_supported)) THEN 'TO_QUALIFY'
 WHEN r.status='IN_REVIEW' AND r.data->>'origin'='EXISTING_REGISTRATION' THEN 'PROOF_TO_VERIFY'
 WHEN r.status='IN_REVIEW' THEN CASE WHEN b.country='CI' THEN 'STANDARD_CHECK' ELSE 'LEGAL_EXCEPTION' END
 WHEN r.status IN ('APPROVED','PREPARED') THEN 'READY_FOR_FILING'
 WHEN r.status='DEPOSIT_REPORTED' THEN CASE WHEN coalesce(trim(r.data->>'officialReference'),'')<>'' THEN 'PROOF_TO_VERIFY' WHEN p_now-r.updated_at<interval '48 hours' THEN 'DEPOSIT_DECLARED' ELSE 'AWAITING_AUTHORITY' END
 ELSE 'TO_QUALIFY' END AS bucket,
 (r.kind='formalizations' AND r.status IN ('DRAFT','INCOMPLETE')) AS draft
 FROM public.records r JOIN public.businesses b ON b.id=r.business_id
 WHERE (p_global OR b.country=ANY(p_scope)) AND (p_country IS NULL OR b.country=p_country)
 AND (p_from IS NULL OR r.updated_at >= p_from::timestamp AT TIME ZONE 'UTC')
 AND (p_to IS NULL OR r.updated_at < (p_to+1)::timestamp AT TIME ZONE 'UTC')
 AND ((r.status IN ('IN_REVIEW','APPROVED','DEPOSIT_REPORTED','OFFICIAL_PROOF_RECORDED') AND (r.status='IN_REVIEW' OR r.kind='formalizations' OR r.data->>'spotCheck'='true')) OR (r.kind='formalizations' AND r.status IN ('DRAFT','INCOMPLETE')))
 AND (trim(p_search)='' OR strpos(public.queue_search_text('SNK-'||upper(left(regexp_replace(r.id::text,'[^a-zA-Z0-9]','','g'),6))),public.queue_search_text(trim(p_search)))>0 OR strpos(public.queue_search_text(r.title),public.queue_search_text(trim(p_search)))>0 OR strpos(public.queue_search_text(b.name),public.queue_search_text(trim(p_search)))>0
 OR EXISTS(SELECT 1 FROM public.memberships m JOIN public.profiles pr ON pr.id=m.user_id WHERE m.business_id=b.id AND ((length(p_term)>=3 AND pr.name ILIKE '%'||p_term||'%') OR (length(p_digits)>=4 AND pr.phone ILIKE '%'||p_digits||'%'))))
), bucket_counts AS (SELECT bucket,count(*) AS n FROM base WHERE NOT draft GROUP BY bucket),
shown AS (SELECT id,updated_at FROM base WHERE CASE WHEN p_filter='DRAFTS' THEN draft WHEN p_filter='ACTIVE' THEN trim(p_search)<>'' OR (NOT draft AND bucket<>'DONE') ELSE NOT draft AND bucket=p_filter END),
stats AS (SELECT count(*) AS total,greatest(1,ceil(count(*)/20.0)::integer) AS pages FROM shown),
pg AS (SELECT least(greatest(1,p_page),pages) AS page,total FROM stats),
ids AS (SELECT s.id,s.updated_at FROM shown s ORDER BY s.updated_at DESC,s.id ASC LIMIT 20 OFFSET ((SELECT page FROM pg)-1)*20)
SELECT jsonb_build_object('page',pg.page,'pageSize',20,'total',pg.total,'active',(SELECT count(*) FROM base WHERE NOT draft AND bucket<>'DONE'),'drafts',(SELECT count(*) FROM base WHERE draft),'buckets',coalesce((SELECT jsonb_object_agg(bucket,n) FROM bucket_counts),'{}'::jsonb),'ids',coalesce((SELECT jsonb_agg(id ORDER BY updated_at DESC,id ASC) FROM ids),'[]'::jsonb),'scanned',(SELECT count(*) FROM base),'truncated',false) FROM pg;
$$;
REVOKE ALL ON FUNCTION public.sankofa_review_queue(boolean,text[],text,text,text,text,date,date,text,integer,timestamptz,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sankofa_review_queue(boolean,text[],text,text,text,text,date,date,text,integer,timestamptz,text[]) TO service_role;
CREATE OR REPLACE FUNCTION public.finalize_document_correction(p_precheck uuid,p_key text,p_docs jsonb,p_applied integer[],p_skipped integer[],p_actor uuid,p_actor_name text) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE pc public.document_prechecks; existing public.document_corrections; d jsonb; ids uuid[]='{}'; note text; actual_id uuid;
BEGIN
 SELECT * INTO pc FROM public.document_prechecks WHERE id=p_precheck FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PRECHECK_NOT_FOUND'; END IF;
 -- The precheck row serializes ALL accepted sets, not merely one idempotency key.
 SELECT * INTO existing FROM public.document_corrections WHERE precheck_id=p_precheck ORDER BY created_at,id LIMIT 1;
 IF FOUND THEN RETURN jsonb_build_object('reused',true,'businessId',pc.business_id,'newDocumentIds',existing.new_document_ids,'applied',existing.applied_items,'skipped',existing.skipped_items); END IF;
 PERFORM 1 FROM public.records WHERE id=pc.record_id AND business_id=pc.business_id AND status IN ('IN_REVIEW','APPROVED') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_STATUS'; END IF;
 IF jsonb_array_length(p_docs)<>2 THEN RAISE EXCEPTION 'TWO_DOCUMENTS_REQUIRED'; END IF;
 note=left('Version corrigée après précontrôle — propositions '||array_to_string(p_applied,', ')||' acceptées par '||p_actor_name,500);
 FOR d IN SELECT value FROM jsonb_array_elements(p_docs) LOOP
  -- Reuse identical immutable content; never mutate an earlier stored document.
  SELECT id INTO actual_id FROM public.documents WHERE business_id=pc.business_id AND checksum=d->>'checksum';
  IF NOT FOUND THEN
   actual_id=(d->>'id')::uuid;
   INSERT INTO public.documents(id,business_id,name,category,mime_type,size,checksum,version,storage_path) VALUES(actual_id,pc.business_id,d->>'name',d->>'category',d->>'mime_type',(d->>'size')::integer,d->>'checksum',1,d->>'storage_path');
  END IF;
  ids=array_append(ids,actual_id);
  INSERT INTO public.record_documents(business_id,record_id,document_id,role,link_source,field,generation_action,linked_by,note) VALUES(pc.business_id,pc.record_id,actual_id,'GENERATED','CORRECTION','','DOCUMENT_CORRECTED',p_actor,note) ON CONFLICT DO NOTHING;
 END LOOP;
 INSERT INTO public.document_corrections(precheck_id,business_id,record_id,source_document_id,new_document_ids,applied_items,skipped_items,applied_by,applied_by_name,idempotency_key) VALUES(pc.id,pc.business_id,pc.record_id,pc.document_id,ids,p_applied,p_skipped,p_actor,left(p_actor_name,120),p_key);
 RETURN jsonb_build_object('reused',false,'businessId',pc.business_id,'newDocumentIds',ids,'applied',p_applied,'skipped',p_skipped);
END; $$;
REVOKE ALL ON FUNCTION public.finalize_document_correction(uuid,text,jsonb,integer[],integer[],uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_document_correction(uuid,text,jsonb,integer[],integer[],uuid,text) TO service_role;
