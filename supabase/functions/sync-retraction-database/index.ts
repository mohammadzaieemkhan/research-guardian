import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Papa from "https://esm.sh/papaparse@5.4.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GITLAB_CSV_URL = 'https://gitlab.com/crossref/retraction-watch-data/-/raw/main/retraction_watch.csv';

interface CSVRow {
  'Record ID'?: string;
  'Title'?: string;
  'Subject'?: string;
  'Institution'?: string;
  'Journal'?: string;
  'Publisher'?: string;
  'Country'?: string;
  'Author'?: string;
  'URLS'?: string;
  'ArticleType'?: string;
  'RetractionDate'?: string;
  'RetractionDOI'?: string;
  'RetractionPubMedID'?: string;
  'OriginalPaperDate'?: string;
  'OriginalPaperDOI'?: string;
  'OriginalPaperPubMedID'?: string;
  'RetractionNature'?: string;
  'Reason'?: string;
  'Paywalled'?: string;
  'Notes'?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('=== Starting Retraction Watch Database Sync ===');
    console.log(`Timestamp: ${new Date().toISOString()}`);
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Missing Supabase configuration');
    }
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch CSV from GitLab
    console.log('Step 1: Fetching CSV from GitLab...');
    console.log(`URL: ${GITLAB_CSV_URL}`);
    
    const response = await fetch(GITLAB_CSV_URL);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch CSV: ${response.status} ${response.statusText}`);
    }

    const csvText = await response.text();
    console.log(`Step 2: Downloaded CSV - ${(csvText.length / 1024 / 1024).toFixed(2)} MB`);

    // Parse CSV with Papa Parse
    console.log('Step 3: Parsing CSV with Papa Parse...');
    const parseResult = Papa.parse<CSVRow>(csvText, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim(),
    });

    if (parseResult.errors.length > 0) {
      console.log(`Parse warnings: ${parseResult.errors.length} errors`);
      parseResult.errors.slice(0, 5).forEach(err => {
        console.log(`  - Row ${err.row}: ${err.message}`);
      });
    }

    const rows = parseResult.data;
    console.log(`Step 4: Parsed ${rows.length} retraction records`);

    // Clear existing data
    console.log('Step 5: Clearing existing retraction data...');
    const { error: deleteError } = await supabase
      .from('retractions')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (deleteError) {
      console.error('Error clearing retractions:', deleteError.message);
      throw new Error(`Failed to clear existing data: ${deleteError.message}`);
    }
    console.log('Existing data cleared successfully');

    // Insert in batches of 500
    const batchSize = 500;
    let processedCount = 0;
    let errorCount = 0;
    const totalBatches = Math.ceil(rows.length / batchSize);

    console.log(`Step 6: Inserting ${rows.length} records in ${totalBatches} batches of ${batchSize}...`);

    for (let i = 0; i < rows.length; i += batchSize) {
      const batchNumber = Math.floor(i / batchSize) + 1;
      const batch = rows.slice(i, i + batchSize).map(row => ({
        record_id: row['Record ID'] || null,
        title: row['Title'] || null,
        subject: row['Subject'] || null,
        institution: row['Institution'] || null,
        journal: row['Journal'] || null,
        publisher: row['Publisher'] || null,
        country: row['Country'] || null,
        author: row['Author'] || null,
        urls: row['URLS'] || null,
        article_type: row['ArticleType'] || null,
        retraction_date: parseDate(row['RetractionDate']),
        retraction_doi: row['RetractionDOI'] || null,
        retraction_pubmed_id: row['RetractionPubMedID'] || null,
        original_paper_date: parseDate(row['OriginalPaperDate']),
        original_paper_doi: row['OriginalPaperDOI'] || null,
        original_paper_pubmed_id: row['OriginalPaperPubMedID'] || null,
        retraction_nature: row['RetractionNature'] || null,
        reason: row['Reason'] || null,
        paywalled: row['Paywalled']?.toLowerCase() === 'true' || row['Paywalled'] === '1',
        notes: row['Notes'] || null,
      }));

      const { error: insertError } = await supabase
        .from('retractions')
        .insert(batch);

      if (insertError) {
        console.error(`Batch ${batchNumber}/${totalBatches} failed:`, insertError.message);
        errorCount += batch.length;
      } else {
        processedCount += batch.length;
        const progress = ((batchNumber / totalBatches) * 100).toFixed(1);
        console.log(`Batch ${batchNumber}/${totalBatches} complete (${progress}%) - ${processedCount} records inserted`);
      }
    }

    console.log('=== Sync Complete ===');
    console.log(`Successfully inserted: ${processedCount} records`);
    console.log(`Failed: ${errorCount} records`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Synced ${processedCount} retraction records from GitLab`,
        totalRecords: processedCount,
        failedRecords: errorCount,
        totalBatches,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('=== Sync Error ===');
    console.error(error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    
    return new Response(
      JSON.stringify({ 
        error: true,
        message: errorMessage,
        success: false,
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

function parseDate(dateValue: string | undefined): string | null {
  if (!dateValue || dateValue.trim() === '') return null;
  
  try {
    // Handle various date formats
    const cleaned = dateValue.trim();
    
    // Try parsing as-is first
    let date = new Date(cleaned);
    
    // If invalid, try common formats
    if (isNaN(date.getTime())) {
      // Try MM/DD/YYYY format
      const parts = cleaned.split(/[\/\-]/);
      if (parts.length === 3) {
        // Assume MM/DD/YYYY or DD/MM/YYYY
        const [a, b, c] = parts.map(p => parseInt(p, 10));
        if (c > 1000) {
          // Year is third
          date = new Date(c, a - 1, b);
        } else if (a > 1000) {
          // Year is first (YYYY-MM-DD)
          date = new Date(a, b - 1, c);
        }
      }
    }
    
    if (isNaN(date.getTime())) return null;
    return date.toISOString().split('T')[0];
  } catch {
    return null;
  }
}
