import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Declare EdgeRuntime for Supabase Edge Functions
declare const EdgeRuntime: {
  waitUntil(promise: Promise<unknown>): void;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GITLAB_CSV_URL = 'https://gitlab.com/crossref/retraction-watch-data/-/raw/main/retraction_watch.csv';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Background sync task
async function performSync(runId: string) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);


  const updateProgress = async (updates: Record<string, unknown>) => {
    await supabase.from('retraction_sync_runs').update(updates).eq('id', runId);
  };

  const isTransientInsertError = (message: string) => {
    const msg = message.toLowerCase();
    return (
      msg.includes('statement timeout') ||
      msg.includes('upstream request timeout') ||
      msg.includes('timeout') ||
      msg.includes('error code 520') ||
      msg.includes('web server is returning an unknown error')
    );
  };

  const insertBatchWithRetry = async (rows: Record<string, unknown>[], batchNo: number) => {
    let delayMs = 500;

    for (let attempt = 1; attempt <= 5; attempt++) {
      const { error } = await supabase.from('retractions').insert(rows);

      if (!error) return;

      const message = error.message ?? 'Unknown insert error';
      if (!isTransientInsertError(message)) {
        throw new Error(`Batch ${batchNo} failed: ${message}`);
      }

      console.warn(
        `[${runId}] Batch ${batchNo} transient insert error (attempt ${attempt}/5): ${message}`,
      );

      await sleep(delayMs);
      delayMs *= 2;
    }

    throw new Error(`Batch ${batchNo} failed after retries`);
  };

  try {
    console.log(`[${runId}] Starting background sync...`);

    // Clear existing data using TRUNCATE
    console.log(`[${runId}] Clearing existing retraction data with TRUNCATE...`);
    const { error: truncateError } = await supabase.rpc('truncate_retractions');

    if (truncateError) {
      console.error(`[${runId}] TRUNCATE failed:`, truncateError.message);
      throw new Error(`Failed to clear existing retractions: ${truncateError.message}`);
    }

    // Fetch CSV with streaming
    console.log(`[${runId}] Fetching CSV from GitLab...`);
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
    const batchSize = 100; // Smaller batches to avoid DB statement timeouts
    let isFirstLine = true;

    console.log(`[${runId}] Processing CSV stream...`);

    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        if (buffer.trim()) {
          const row = parseCSVRow(buffer, headers);
          if (row) batch.push(row);
        }
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;

        if (isFirstLine) {
          headers = parseCSVLine(line);
          console.log(`[${runId}] Headers: ${headers.length} columns`);
          isFirstLine = false;
          continue;
        }

        const row = parseCSVRow(line, headers);
        if (row) batch.push(row);

        if (batch.length >= batchSize) {
          batchNumber++;

          // Insert with retry/backoff to handle transient backend/DB timeouts.
          await insertBatchWithRetry(batch, batchNumber);

          processedCount += batch.length;
          console.log(`[${runId}] Batch ${batchNumber}: ${processedCount} records`);

          // Update progress every batch (cheap row update)
          await updateProgress({
            processed_count: processedCount,
            failed_count: errorCount,
            batch_number: batchNumber,
          });

          batch = [];
        }
      }
    }

    // Final batch
    if (batch.length > 0) {
      batchNumber++;

      await insertBatchWithRetry(batch, batchNumber);

      processedCount += batch.length;

      await updateProgress({
        processed_count: processedCount,
        failed_count: errorCount,
        batch_number: batchNumber,
      });
    }

    console.log(`[${runId}] Sync complete: ${processedCount} records, ${errorCount} failed`);
    
    await updateProgress({
      status: 'completed',
      processed_count: processedCount,
      failed_count: errorCount,
      batch_number: batchNumber,
      total_batches: batchNumber,
      finished_at: new Date().toISOString(),
    });

  } catch (error) {
    console.error(`[${runId}] Sync error:`, error);
    await updateProgress({
      status: 'failed',
      error_message: error instanceof Error ? error.message : 'Unknown error',
      finished_at: new Date().toISOString(),
    });
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Missing Supabase configuration');
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const url = new URL(req.url);

    let body: any = null;
    // supabase-js invoke() sends JSON POST bodies; status polling uses that.
    if (req.method !== 'GET') {
      try {
        body = await req.json();
      } catch {
        body = null;
      }
    }

    const action = (body?.action as string | undefined) ?? url.searchParams.get('action') ?? undefined;
    const runId = (body?.runId as string | undefined) ?? url.searchParams.get('runId') ?? undefined;

    // Check status of a sync run (supports POST body or query params)
    if (action === 'status') {
      if (!runId) {
        return new Response(
          JSON.stringify({ error: true, message: 'Missing runId parameter' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      const { data, error } = await supabase
        .from('retraction_sync_runs')
        .select('*')
        .eq('id', runId)
        .single();

      if (error) {
        return new Response(
          JSON.stringify({ error: true, message: error.message }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      return new Response(JSON.stringify({ success: true, ...data }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Start a new sync
    console.log('=== Starting Retraction Watch Database Sync ===');

    // Create sync run record
    const { data: run, error: runError } = await supabase
      .from('retraction_sync_runs')
      .insert({ status: 'running' })
      .select()
      .single();

    if (runError || !run) {
      throw new Error(`Failed to create sync run: ${runError?.message}`);
    }

    const newRunId = run.id;
    console.log(`Created sync run: ${newRunId}`);

    // Start background task
    EdgeRuntime.waitUntil(performSync(newRunId));

    // Return immediately with run ID for polling
    return new Response(
      JSON.stringify({
        success: true,
        message: 'Sync started in background',
        runId: newRunId,
        statusUrl: `?action=status&runId=${newRunId}`,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('=== Sync Error ===', error);

    return new Response(
      JSON.stringify({
        error: true,
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        success: false,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});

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

function parseCSVRow(line: string, headers: string[]): Record<string, unknown> | null {
  const values = parseCSVLine(line);
  if (values.length < 5) return null;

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
