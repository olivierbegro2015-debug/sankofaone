ALTER TABLE public.passkey_credentials DROP CONSTRAINT IF EXISTS passkey_credentials_credential_id_check;
ALTER TABLE public.passkey_credentials DROP CONSTRAINT IF EXISTS passkey_credentials_public_key_check;
ALTER TABLE public.passkey_credentials ADD CONSTRAINT passkey_credentials_credential_id_check CHECK (credential_id ~ '^[A-Za-z0-9_-]+$' AND char_length(credential_id) BETWEEN 16 AND 1400);
ALTER TABLE public.passkey_credentials ADD CONSTRAINT passkey_credentials_public_key_check CHECK (public_key ~ '^[A-Za-z0-9_-]+$' AND char_length(public_key) BETWEEN 16 AND 2000);