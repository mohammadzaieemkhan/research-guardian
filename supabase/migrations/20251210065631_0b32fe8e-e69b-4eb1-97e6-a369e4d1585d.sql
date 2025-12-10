-- Create storage bucket for retraction watch database
INSERT INTO storage.buckets (id, name, public) VALUES ('retraction-watch', 'retraction-watch', false);

-- Storage policy for uploading files
CREATE POLICY "Allow public uploads to retraction-watch" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'retraction-watch');

-- Storage policy for reading files
CREATE POLICY "Allow public reads from retraction-watch" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'retraction-watch');

-- Create retractions table for parsed data
CREATE TABLE public.retractions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  record_id TEXT,
  title TEXT,
  author TEXT,
  subject TEXT,
  institution TEXT,
  country TEXT,
  journal TEXT,
  publisher TEXT,
  retraction_date DATE,
  original_paper_date DATE,
  retraction_doi TEXT,
  original_paper_doi TEXT,
  retraction_pubmed_id TEXT,
  original_paper_pubmed_id TEXT,
  reason TEXT,
  paywalled BOOLEAN DEFAULT false,
  notes TEXT,
  author_search_terms TEXT[],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.retractions ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Allow public read access to retractions" 
ON public.retractions FOR SELECT 
USING (true);

-- Allow public insert (for import)
CREATE POLICY "Allow public insert to retractions" 
ON public.retractions FOR INSERT 
WITH CHECK (true);

-- Create index for author search
CREATE INDEX idx_retractions_author ON public.retractions USING gin(author_search_terms);
CREATE INDEX idx_retractions_title ON public.retractions USING gin(to_tsvector('english', title));