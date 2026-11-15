ALTER TABLE public.business_passports ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'GENERAL';
ALTER TABLE public.business_passports ADD COLUMN IF NOT EXISTS recipient_kind text;
ALTER TABLE public.business_passports ADD CONSTRAINT business_passports_purpose_check CHECK (purpose IN ('GENERAL', 'FINANCING'));
ALTER TABLE public.business_passports ADD CONSTRAINT business_passports_recipient_kind_check CHECK (
  (purpose = 'GENERAL' AND recipient_kind IS NULL)
  OR (purpose = 'FINANCING' AND recipient_kind IN ('BANK', 'MICROFINANCE', 'FUND', 'OTHER'))
);
CREATE INDEX IF NOT EXISTS business_passports_financing_idx ON public.business_passports(purpose, created_at DESC) WHERE purpose = 'FINANCING';
COMMENT ON COLUMN public.business_passports.purpose IS 'FINANCING = the owner shared this passport as a financing request; never implies any credit decision.';