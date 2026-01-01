-- Fix the truncate_retractions function to set search_path
CREATE OR REPLACE FUNCTION public.truncate_retractions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET statement_timeout = '0'
AS $$
BEGIN
  TRUNCATE TABLE public.retractions;
END;
$$;