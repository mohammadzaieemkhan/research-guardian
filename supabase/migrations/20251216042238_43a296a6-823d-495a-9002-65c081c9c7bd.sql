-- Add new columns to retractions table for GitLab Retraction Watch data
ALTER TABLE public.retractions ADD COLUMN IF NOT EXISTS urls text;
ALTER TABLE public.retractions ADD COLUMN IF NOT EXISTS article_type text;
ALTER TABLE public.retractions ADD COLUMN IF NOT EXISTS retraction_nature text;

-- Remove google_scholar_id column (not in source data)
ALTER TABLE public.retractions DROP COLUMN IF EXISTS google_scholar_id;

-- Add index for faster DOI lookups
CREATE INDEX IF NOT EXISTS idx_retractions_original_paper_doi ON public.retractions(original_paper_doi);
CREATE INDEX IF NOT EXISTS idx_retractions_author ON public.retractions(author);
CREATE INDEX IF NOT EXISTS idx_retractions_title ON public.retractions USING gin(to_tsvector('english', coalesce(title, '')));

-- Add policy for delete (needed for sync)
DROP POLICY IF EXISTS "Allow public delete from retractions" ON public.retractions;
CREATE POLICY "Allow public delete from retractions" ON public.retractions FOR DELETE USING (true);