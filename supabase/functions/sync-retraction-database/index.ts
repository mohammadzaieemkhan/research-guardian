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
    console.log('=== Starting Retraction Watch Database Sync ===');
    console.log(`Timestamp: ${new Date().toISOString()}`);
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Missing Supabase configuration');
    }
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Clear existing data first
    console.log('Step 1: Clearing existing retraction data...');
    const { error: deleteError } = await supabase
      .from('retractions')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (deleteError) {
      console.error('Error clearing retractions:', deleteError.message);
      throw new Error(`Failed to clear existing data: ${deleteError.message}`);
    }
    console.log('Existing data cleared successfully');

    // Fetch CSV with streaming
    console.log('Step 2: Fetching CSV from GitLab (streaming)...');
    console.log(`URL: ${GITLAB_CSV_URL}`);
    
    const response = await fetch(GITLAB_CSV_URL);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch CSV: ${response.status} ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('Failed to get response reader');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let headers: string[] = [];
    let batch: Record<string, unknown>[] = [];
    let processedCount = 0;
    let errorCount = 0;
    let batchNumber = 0;
    const batchSize = 500;
    let isFirstLine = true;

    console.log('Step 3: Processing CSV stream...');

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) {
        // Process remaining buffer
        if (buffer.trim()) {
          const row = parseCSVRow(buffer, headers);
          if (row) {
            batch.push(row);
          }
        }
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete line in buffer

      for (const line of lines) {
        if (!line.trim()) continue;

        if (isFirstLine) {
          headers = parseCSVLine(line);
          console.log(`Headers found: ${headers.length} columns`);
          isFirstLine = false;
          continue;
        }

        const row = parseCSVRow(line, headers);
        if (row) {
          batch.push(row);
        }

        // Insert batch when full
        if (batch.length >= batchSize) {
          batchNumber++;
          const { error: insertError } = await supabase
            .from('retractions')
            .insert(batch);

          if (insertError) {
            console.error(`Batch ${batchNumber} failed:`, insertError.message);
            errorCount += batch.length;
          } else {
            processedCount += batch.length;
            console.log(`Batch ${batchNumber} complete - ${processedCount} records inserted`);
          }
          batch = [];
        }
      }
    }

    // Insert final batch
    if (batch.length > 0) {
      batchNumber++;
      const { error: insertError } = await supabase
        .from('retractions')
        .insert(batch);

      if (insertError) {
        console.error(`Final batch ${batchNumber} failed:`, insertError.message);
        errorCount += batch.length;
      } else {
        processedCount += batch.length;
        console.log(`Final batch ${batchNumber} complete - ${processedCount} records inserted`);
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
        totalBatches: batchNumber,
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

// Parse a single CSV line handling quoted fields
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];
    
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// Parse a CSV row into a database record
function parseCSVRow(line: string, headers: string[]): Record<string, unknown> | null {
  const values = parseCSVLine(line);
  if (values.length < 5) return null; // Skip invalid rows

  const getValue = (headerName: string): string | null => {
    const idx = headers.indexOf(headerName);
    if (idx === -1) return null;
    const val = values[idx];
    return val && val.trim() !== '' ? val.trim() : null;
  };

  return {
    record_id: getValue('Record ID'),
    title: getValue('Title'),
    subject: getValue('Subject'),
    institution: getValue('Institution'),
    journal: getValue('Journal'),
    publisher: getValue('Publisher'),
    country: getValue('Country'),
    author: getValue('Author'),
    urls: getValue('URLS'),
    article_type: getValue('ArticleType'),
    retraction_date: parseDate(getValue('RetractionDate')),
    retraction_doi: getValue('RetractionDOI'),
    retraction_pubmed_id: getValue('RetractionPubMedID'),
    original_paper_date: parseDate(getValue('OriginalPaperDate')),
    original_paper_doi: getValue('OriginalPaperDOI'),
    original_paper_pubmed_id: getValue('OriginalPaperPubMedID'),
    retraction_nature: getValue('RetractionNature'),
    reason: getValue('Reason'),
    paywalled: getValue('Paywalled')?.toLowerCase() === 'true' || getValue('Paywalled') === '1',
    notes: getValue('Notes'),
  };
}

function parseDate(dateValue: string | null): string | null {
  if (!dateValue || dateValue.trim() === '') return null;
  
  try {
    const cleaned = dateValue.trim();
    let date = new Date(cleaned);
    
    if (isNaN(date.getTime())) {
      const parts = cleaned.split(/[\/\-]/);
      if (parts.length === 3) {
        const [a, b, c] = parts.map(p => parseInt(p, 10));
        if (c > 1000) {
          date = new Date(c, a - 1, b);
        } else if (a > 1000) {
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
