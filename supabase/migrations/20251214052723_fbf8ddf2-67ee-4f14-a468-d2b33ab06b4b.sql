-- Add Google Scholar ID column to retractions table for better matching
ALTER TABLE public.retractions ADD COLUMN IF NOT EXISTS google_scholar_id TEXT;

-- Create index for faster Scholar ID lookups
CREATE INDEX IF NOT EXISTS idx_retractions_google_scholar_id ON public.retractions(google_scholar_id);