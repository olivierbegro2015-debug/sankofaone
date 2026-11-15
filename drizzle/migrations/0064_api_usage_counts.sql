CREATE OR REPLACE FUNCTION public.api_submission_counts(_clients uuid[], _since timestamptz)
RETURNS TABLE(client_id uuid, status text, n bigint) LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT s.client_id, s.status, count(*) FROM public.api_submissions s
  WHERE s.client_id = ANY(_clients) AND s.created_at > _since GROUP BY s.client_id, s.status
$$;
REVOKE ALL ON FUNCTION public.api_submission_counts(uuid[], timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_submission_counts(uuid[], timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.api_request_counts(_clients uuid[], _since timestamptz)
RETURNS TABLE(client_id uuid, calls bigint, errors bigint) LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT l.client_id, count(*), count(*) FILTER (WHERE l.status >= 400) FROM public.api_request_log l
  WHERE l.client_id = ANY(_clients) AND l.created_at >= _since GROUP BY l.client_id
$$;
REVOKE ALL ON FUNCTION public.api_request_counts(uuid[], timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_request_counts(uuid[], timestamptz) TO service_role;