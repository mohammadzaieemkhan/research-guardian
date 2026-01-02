-- Add RLS policy for retraction_sync_runs (allow public read for status polling)
CREATE POLICY "Allow public read access to sync runs" 
ON public.retraction_sync_runs 
FOR SELECT 
USING (true);