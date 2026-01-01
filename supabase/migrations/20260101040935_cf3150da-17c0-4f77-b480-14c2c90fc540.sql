-- Create a function to truncate retractions table (bypasses statement timeout)
CREATE OR REPLACE FUNCTION public.truncate_retractions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET statement_timeout = '0'
AS $$
BEGIN
  TRUNCATE TABLE public.retractions;
END;
$$;