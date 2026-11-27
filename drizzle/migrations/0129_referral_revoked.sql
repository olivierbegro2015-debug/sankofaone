ALTER TABLE public.referrals DROP CONSTRAINT IF EXISTS referrals_status_check;
ALTER TABLE public.referrals ADD CONSTRAINT referrals_status_check CHECK (status = ANY (ARRAY['PENDING','REWARDED','REVOKED']));
ALTER TABLE public.referrals ADD COLUMN IF NOT EXISTS revoked_at timestamptz;