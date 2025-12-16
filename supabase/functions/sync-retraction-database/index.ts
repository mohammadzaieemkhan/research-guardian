import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GITLAB_CSV_URL = 'https://gitlab.com/crossref/retraction-watch-data/-/raw/main/retraction_watch.csv';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Starting Retraction Watch database sync from GitLab...');
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch CSV from GitLab
    console.log('Fetching CSV from GitLab...');
    const response = await fetch(GITLAB_CSV_URL);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch CSV: ${response.statusText}`);
    }

    const csvText = await response.text();
    console.log(`Downloaded CSV: ${csvText.length} bytes`);

    // Parse CSV
    const rows = parseCSV(csvText);
    console.log(`Parsed ${rows.length} retraction records`);

    // Clear existing data
    console.log('Clearing existing retraction data...');
    const { error: deleteError } = await supabase
      .from('retractions')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all rows

    if (deleteError) {
      console.error('Error clearing retractions:', deleteError);
    }

    // Insert in batches
    const batchSize = 500;
    let processedCount = 0;

    for (let i = 0; i < rows.length; i += batchSize) {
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
        console.error(`Error inserting batch ${i / batchSize + 1}:`, insertError);
      } else {
        processedCount += batch.length;
        console.log(`Inserted batch ${i / batchSize + 1}, total: ${processedCount}`);
      }
    }

    console.log(`Sync complete. Processed ${processedCount} records.`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Synced ${processedCount} retraction records from GitLab`,
        totalRecords: processedCount 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Sync error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

function parseCSV(csvText: string): Record<string, string>[] {
  const lines = csvText.split('\n');
  if (lines.length < 2) return [];
  
  const headers = parseCSVLine(lines[0]);
  const rows: Record<string, string>[] = [];
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const values = parseCSVLine(line);
    const row: Record<string, string> = {};
    
    headers.forEach((header, index) => {
      row[header.trim()] = values[index]?.trim() || '';
    });
    
    rows.push(row);
  }
  
  return rows;
}

function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];
    
    if (char === '"' && !inQuotes) {
      inQuotes = true;
    } else if (char === '"' && inQuotes) {
      if (nextChar === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = false;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current);
  
  return values;
}

function parseDate(dateValue: string | undefined): string | null {
  if (!dateValue || dateValue.trim() === '') return null;
  
  try {
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) return null;
    return date.toISOString().split('T')[0];
  } catch {
    return null;
  }
}
