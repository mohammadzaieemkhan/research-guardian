-- Track long-running retraction database sync progress
CREATE TABLE IF NOT EXISTS public.retraction_sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'running',
  processed_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  batch_number INTEGER NOT NULL DEFAULT 0,
  total_batches INTEGER,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  error_message TEXT
);

ALTER TABLE public.retraction_sync_runs ENABLE ROW LEVEL SECURITY;

-- No RLS policies: only server-side (service role) access is allowed.

CREATE INDEX IF NOT EXISTS idx_retraction_sync_runs_started_at
  ON public.retraction_sync_runs (started_at DESC);
