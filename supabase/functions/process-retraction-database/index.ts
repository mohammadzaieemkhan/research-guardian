import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as XLSX from "https://esm.sh/xlsx@0.18.5";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { fileName } = await req.json();
    console.log('Processing retraction database file:', fileName);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Download file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from('retraction-watch')
      .download(fileName);

    if (downloadError) {
      throw new Error(`Failed to download file: ${downloadError.message}`);
    }

    console.log('File downloaded, parsing Excel...');

    // Parse Excel file
    const arrayBuffer = await fileData.arrayBuffer();
    const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    console.log(`Parsed ${jsonData.length} rows from Excel`);

    // Clear existing data
    const { error: deleteError } = await supabase
      .from('retractions')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (deleteError) {
      console.error('Error clearing existing data:', deleteError);
    }

    // Process and insert in batches
    const batchSize = 500;
    let recordCount = 0;

    for (let i = 0; i < jsonData.length; i += batchSize) {
      const batch = jsonData.slice(i, i + batchSize);
      
      const records = batch.map((row: any) => {
        // Extract author names for search
        const authorName = row['Author'] || row['author'] || row['AUTHORS'] || '';
        const searchTerms = authorName
          .split(/[,;&]/)
          .map((name: string) => name.trim().toLowerCase())
          .filter((name: string) => name.length > 2);

        return {
          record_id: row['Record ID'] || row['ID'] || null,
          title: row['Title'] || row['TITLE'] || row['Paper Title'] || null,
          author: authorName || null,
          subject: row['Subject'] || row['SUBJECT'] || null,
          institution: row['Institution'] || row['INSTITUTION'] || null,
          country: row['Country'] || row['COUNTRY'] || null,
          journal: row['Journal'] || row['JOURNAL'] || null,
          publisher: row['Publisher'] || row['PUBLISHER'] || null,
          retraction_date: parseDate(row['Retraction Date'] || row['RETRACTION DATE']),
          original_paper_date: parseDate(row['Original Paper Date'] || row['ORIGINAL PAPER DATE']),
          retraction_doi: row['Retraction DOI'] || row['RETRACTION DOI'] || null,
          original_paper_doi: row['Original Paper DOI'] || row['DOI'] || null,
          retraction_pubmed_id: row['Retraction PubMed ID'] || null,
          original_paper_pubmed_id: row['Original Paper PubMed ID'] || row['PubMed ID'] || null,
          reason: row['Reason'] || row['REASON'] || row['Reasons for Retraction'] || null,
          paywalled: row['Paywalled'] === 'Yes' || row['Paywalled'] === true,
          notes: row['Notes'] || row['NOTES'] || null,
          author_search_terms: searchTerms.length > 0 ? searchTerms : null,
        };
      });

      const { error: insertError } = await supabase
        .from('retractions')
        .insert(records);

      if (insertError) {
        console.error(`Error inserting batch ${i / batchSize}:`, insertError);
      } else {
        recordCount += records.length;
        console.log(`Inserted batch ${i / batchSize + 1}, total: ${recordCount}`);
      }
    }

    console.log(`Successfully processed ${recordCount} records`);

    return new Response(
      JSON.stringify({ success: true, recordCount }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error processing retraction database:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function parseDate(dateValue: any): string | null {
  if (!dateValue) return null;
  
  try {
    if (typeof dateValue === 'number') {
      // Excel serial date
      const date = new Date((dateValue - 25569) * 86400 * 1000);
      return date.toISOString().split('T')[0];
    }
    
    if (typeof dateValue === 'string') {
      const date = new Date(dateValue);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0];
      }
    }
  } catch (e) {
    console.error('Date parse error:', e);
  }
  
  return null;
}
