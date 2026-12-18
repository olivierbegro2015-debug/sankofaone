CREATE TABLE public.carnet_ops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  seq integer NOT NULL CHECK (seq > 0),
  client_ref text NOT NULL CHECK (client_ref ~ '^[A-Za-z0-9_-]{8,64}$'),
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  kind text NOT NULL CHECK (kind IN ('OPENING','SALE','EXPENSE','OWNER_IN','OWNER_OUT','TRANSFER','SETTLEMENT','CLOSE','CANCEL')),
  op_date date NOT NULL,
  currency text NOT NULL CHECK (char_length(currency) = 3),
  amount bigint NOT NULL CHECK (amount >= 0 AND amount <= 1000000000000),
  received jsonb NOT NULL DEFAULT '{}'::jsonb,
  account text CHECK (account IN ('CASH','MOBILE','BANK')),
  to_account text CHECK (to_account IN ('CASH','MOBILE','BANK')),
  customer text NOT NULL DEFAULT '' CHECK (char_length(customer) <= 120),
  allocations jsonb NOT NULL DEFAULT '[]'::jsonb,
  label text NOT NULL DEFAULT '' CHECK (char_length(label) <= 200),
  reason text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 300),
  cancels_id uuid REFERENCES public.carnet_ops(id),
  expected bigint,
  rules_version text NOT NULL CHECK (char_length(rules_version) BETWEEN 1 AND 40),
  author_id uuid NOT NULL,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 200),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, seq),
  UNIQUE (business_id, client_ref),
  CHECK ((kind = 'CANCEL') = (cancels_id IS NOT NULL)),
  CHECK (kind IN ('CLOSE','CANCEL') OR amount > 0),
  CHECK ((kind = 'TRANSFER') = (to_account IS NOT NULL)),
  CHECK ((kind = 'CLOSE') = (expected IS NOT NULL))
);
CREATE UNIQUE INDEX carnet_ops_one_cancel ON public.carnet_ops (cancels_id) WHERE cancels_id IS NOT NULL;
ALTER TABLE public.carnet_ops ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.carnet_ops FROM anon, authenticated;
GRANT SELECT, INSERT ON public.carnet_ops TO service_role;
CREATE TRIGGER carnet_ops_immutable BEFORE UPDATE OR DELETE ON public.carnet_ops FOR EACH ROW EXECUTE FUNCTION public.block_change();
COMMENT ON TABLE public.carnet_ops IS 'Daily notebook (carnet de la journée). Append-only: a mistake is undone by a CANCEL row with a reason. seq orders the operations of one business and makes concurrent writes retry; client_ref + payload_hash make a replayed request return the first result. Read and written only through the engine.';