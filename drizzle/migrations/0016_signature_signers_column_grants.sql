REVOKE SELECT ON public.signature_signers FROM authenticated;
GRANT SELECT (id, request_id, position, name, email, status, signed_at, signed_document_id) ON public.signature_signers TO authenticated;