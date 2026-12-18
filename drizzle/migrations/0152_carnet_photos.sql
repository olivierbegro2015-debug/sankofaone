CREATE TABLE public.carnet_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  op_id uuid NOT NULL REFERENCES public.carnet_ops(id),
  client_ref text NOT NULL CHECK (client_ref ~ '^[A-Za-z0-9_-]{8,64}$'),
  doc_type text NOT NULL CHECK (doc_type IN ('RECEIPT','INVOICE','MOBILE_MONEY','BANK_SLIP','DELIVERY','ID_CARD','PASSPORT','OTHER_ID','UTILITY_BILL','OTHER')),
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png')),
  size integer NOT NULL CHECK (size > 0 AND size <= 3145728),
  checksum text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
  storage_path text NOT NULL CHECK (char_length(storage_path) BETWEEN 1 AND 200),
  author_id uuid NOT NULL,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 200),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, client_ref),
  UNIQUE (op_id, checksum)
);
CREATE INDEX carnet_photos_business_time ON public.carnet_photos (business_id, recorded_at, id);
ALTER TABLE public.carnet_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.carnet_photos FROM anon, authenticated;
GRANT SELECT, INSERT ON public.carnet_photos TO service_role;
CREATE TRIGGER carnet_photos_immutable BEFORE UPDATE OR DELETE ON public.carnet_photos FOR EACH ROW EXECUTE FUNCTION public.block_change();
COMMENT ON TABLE public.carnet_photos IS 'Photos attached to carnet operations (receipt, invoice, ID…). Append-only; files live in the private carnet-photos bucket and are read and written only through the engine.';