-- Track upstream CSV version so we can skip re-sync when GitLab hasn't changed
CREATE TABLE IF NOT EXISTS public.retraction_source_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_url text NOT NULL UNIQUE,
  etag text NULL,
  last_modified text NULL,
  content_length bigint NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.retraction_source_state ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename = 'retraction_source_state'
      AND policyname = 'Allow public read access to source state'
  ) THEN
    CREATE POLICY "Allow public read access to source state"
    ON public.retraction_source_state
    FOR SELECT
    USING (true);
  END IF;
END $$;

-- Optional but helpful for performance if we later move to upsert-based incremental sync
-- (unique index also supports ON CONFLICT).
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'i'
      AND c.relname = 'retractions_record_id_uq'
      AND n.nspname = 'public'
  ) THEN
    CREATE UNIQUE INDEX retractions_record_id_uq
    ON public.retractions (record_id)
    WHERE record_id IS NOT NULL;
  END IF;
END $$;