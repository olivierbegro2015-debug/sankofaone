CREATE TABLE public.activity_book_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id),
  operation_date date NOT NULL,
  nature text NOT NULL CHECK (nature IN ('RESOURCE','USE')),
  counterpart text NOT NULL CHECK (char_length(btrim(counterpart)) BETWEEN 2 AND 200),
  amount bigint NOT NULL CHECK (amount <> 0),
  currency text NOT NULL CHECK (char_length(currency) = 3),
  payment text NOT NULL CHECK (payment IN ('CASH','OTHER')),
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 2 AND 200),
  corrects_id uuid REFERENCES public.activity_book_entries(id),
  author_id uuid NOT NULL,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 200),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CHECK (corrects_id IS NOT NULL OR amount > 0)
);
GRANT SELECT, INSERT ON public.activity_book_entries TO service_role;
REVOKE ALL ON public.activity_book_entries FROM anon, authenticated;
ALTER TABLE public.activity_book_entries ENABLE ROW LEVEL SECURITY;
CREATE INDEX activity_book_entries_business ON public.activity_book_entries (business_id, operation_date, recorded_at);
CREATE UNIQUE INDEX activity_book_entries_one_correction ON public.activity_book_entries (corrects_id) WHERE corrects_id IS NOT NULL;
CREATE TRIGGER activity_book_entries_immutable BEFORE UPDATE OR DELETE ON public.activity_book_entries FOR EACH ROW EXECUTE FUNCTION public.block_change();
COMMENT ON TABLE public.activity_book_entries IS 'Private activity book (AUDCG art. 31). Append-only; corrections are opposing entries. Read and written only through the engine after a paid-subscription check.';