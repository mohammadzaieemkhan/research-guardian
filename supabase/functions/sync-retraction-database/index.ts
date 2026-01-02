import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Papa from "https://esm.sh/papaparse@5.4.1";

// Declare EdgeRuntime for Supabase Edge Functions
declare const EdgeRuntime: {
  waitUntil(promise: Promise<unknown>): void;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Source of truth (requested):
// https://gitlab.com/crossref/retraction-watch-data/-/raw/main/UpdatedPapers.csv
const GITLAB_CSV_URL = 'https://gitlab.com/crossref/retraction-watch-data/-/raw/main/UpdatedPapers.csv';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Background sync task
async function performSync(runId: string) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const updateProgress = async (updates: Record<string, unknown>) => {
    const { error } = await supabase.from('retraction_sync_runs').update(updates).eq('id', runId);
    if (error) console.warn(`[${runId}] Progress update warning: ${error.message}`);
  };

  const isTransientDbError = (message: string) => {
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
    let delayMs = 750;

    for (let attempt = 1; attempt <= 5; attempt++) {
      const { error } = await supabase.from('retractions').insert(rows);
      if (!error) return;

      const message = error.message ?? 'Unknown insert error';
      if (!isTransientDbError(message)) {
        throw new Error(`Batch ${batchNo} failed: ${message}`);
      }

      console.warn(`[${runId}] Batch ${batchNo} transient insert error (attempt ${attempt}/5): ${message}`);
      await sleep(delayMs);
      delayMs = Math.min(delayMs * 2, 10_000);
    }

    throw new Error(`Batch ${batchNo} failed after retries`);
  };

  try {
    console.log(`[${runId}] Starting background sync...`);

    // Clear existing data using TRUNCATE (fast)
    console.log(`[${runId}] Clearing existing retraction data with TRUNCATE...`);
    const { error: truncateError } = await supabase.rpc('truncate_retractions');

    if (truncateError) {
      console.error(`[${runId}] TRUNCATE failed:`, truncateError.message);
      throw new Error(`Failed to clear existing retractions: ${truncateError.message}`);
    }

    console.log(`[${runId}] Fetching CSV from GitLab...`);
    const response = await fetch(GITLAB_CSV_URL);
    if (!response.ok) {
      throw new Error(`Failed to fetch CSV: ${response.status} ${response.statusText}`);
    }

    // Papa Parse (requested) – parse in memory for correctness (handles quotes/newlines)
    const csvText = await response.text();
    const parsed = Papa.parse<Record<string, string | undefined>>(csvText, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });

    if (parsed.errors?.length) {
      console.warn(`[${runId}] CSV parse warnings: ${parsed.errors.length}`);
      console.warn(`[${runId}] First parse warning:`, parsed.errors[0]);
    }

    const allRows = (parsed.data ?? [])
      .map(mapCsvRow)
      .filter((r): r is Record<string, unknown> => Boolean(r));

    const batchSize = 500; // requested & reduces number of DB calls
    const totalBatches = Math.ceil(allRows.length / batchSize);

    let processedCount = 0;
    let errorCount = 0;
    let batchNumber = 0;

    console.log(`[${runId}] Parsed ${allRows.length} rows. Inserting in ${totalBatches} batches...`);

    for (let i = 0; i < allRows.length; i += batchSize) {
      batchNumber++;
      const batch = allRows.slice(i, i + batchSize);

      try {
        await insertBatchWithRetry(batch, batchNumber);
        processedCount += batch.length;
      } catch (e) {
        errorCount += batch.length;
        console.error(`[${runId}] Batch ${batchNumber} failed permanently:`, e);
      }

      await updateProgress({
        processed_count: processedCount,
        failed_count: errorCount,
        batch_number: batchNumber,
        total_batches: totalBatches,
      });

      console.log(`[${runId}] Batch ${batchNumber}/${totalBatches}: processed=${processedCount}, failed=${errorCount}`);
    }

    console.log(`[${runId}] Sync complete: ${processedCount} records, ${errorCount} failed`);

    await updateProgress({
      status: 'completed',
      processed_count: processedCount,
      failed_count: errorCount,
      batch_number: batchNumber,
      total_batches: totalBatches,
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

    // Prevent concurrent runs (huge source of timeouts)
    const { data: existing, error: existingError } = await supabase
      .from('retraction_sync_runs')
      .select('id, started_at')
      .eq('status', 'running')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!existingError && existing?.id) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'A sync is already running',
          runId: existing.id,
          statusUrl: `?action=status&runId=${existing.id}`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const newRunId = crypto.randomUUID();

    // Create sync run record (no SELECT/returning)
    let lastErr: unknown = null;
    for (let attempt = 1; attempt <= 5; attempt++) {
      const { error: runError } = await supabase.from('retraction_sync_runs').insert({
        id: newRunId,
        status: 'running',
      });

      if (!runError) {
        lastErr = null;
        break;
      }

      lastErr = runError;
      const msg = (runError.message ?? '').toLowerCase();
      const transient = msg.includes('timeout') || msg.includes('upstream request timeout');
      if (!transient) break;

      await sleep(500 * attempt);
    }

    if (lastErr) {
      const message = lastErr instanceof Error ? lastErr.message : String(lastErr);
      throw new Error(`Failed to create sync run: ${message}`);
    }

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

type CsvRow = Record<string, string | undefined>;

function getString(row: CsvRow, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
  }
  return null;
}

function parseBoolean(value: string | null): boolean | null {
  if (value === null) return null;
  const v = value.trim().toLowerCase();
  if (['true', '1', 'yes', 'y'].includes(v)) return true;
  if (['false', '0', 'no', 'n'].includes(v)) return false;
  return null;
}

function mapCsvRow(row: CsvRow): Record<string, unknown> | null {
  // Keep this tolerant to minor header naming differences.
  const recordId = getString(row, 'Record ID', 'RecordID', 'record_id', 'recordid');
  const title = getString(row, 'Title', 'title');

  // Skip totally empty rows
  if (!recordId && !title) return null;

  return {
    record_id: recordId,
    title,
    subject: getString(row, 'Subject', 'subject'),
    institution: getString(row, 'Institution', 'institution'),
    journal: getString(row, 'Journal', 'journal'),
    publisher: getString(row, 'Publisher', 'publisher'),
    country: getString(row, 'Country', 'country'),
    author: getString(row, 'Author', 'author'),
    urls: getString(row, 'URLS', 'URLs', 'Urls', 'urls', 'URL'),
    article_type: getString(row, 'ArticleType', 'Article Type', 'article_type'),
    retraction_date: parseDate(getString(row, 'RetractionDate', 'Retraction Date', 'retraction_date')),
    retraction_doi: getString(row, 'RetractionDOI', 'Retraction DOI', 'retraction_doi'),
    retraction_pubmed_id: getString(row, 'RetractionPubMedID', 'Retraction PubMed ID', 'retraction_pubmed_id'),
    original_paper_date: parseDate(getString(row, 'OriginalPaperDate', 'Original Paper Date', 'original_paper_date')),
    original_paper_doi: getString(row, 'OriginalPaperDOI', 'Original Paper DOI', 'original_paper_doi'),
    original_paper_pubmed_id: getString(row, 'OriginalPaperPubMedID', 'Original Paper PubMed ID', 'original_paper_pubmed_id'),
    retraction_nature: getString(row, 'RetractionNature', 'Retraction Nature', 'retraction_nature'),
    reason: getString(row, 'Reason', 'reason'),
    paywalled: parseBoolean(getString(row, 'Paywalled', 'paywalled')),
    notes: getString(row, 'Notes', 'notes'),
  };
}

function parseDate(dateValue: string | null): string | null {
  if (!dateValue || dateValue.trim() === '') return null;

  try {
    const cleaned = dateValue.trim();
    let date = new Date(cleaned);

    // Try common numeric formats when native parsing fails
    if (isNaN(date.getTime())) {
      const parts = cleaned.split(/[\/\-]/).map((p) => p.trim()).filter(Boolean);
      if (parts.length === 3) {
        const [a, b, c] = parts.map((p) => parseInt(p, 10));
        // Heuristic: if first part is year
        if (a > 1000) date = new Date(a, b - 1, c);
        // Heuristic: if last part is year
        else if (c > 1000) date = new Date(c, a - 1, b);
      }
    }

    if (isNaN(date.getTime())) return null;
    return date.toISOString().split('T')[0];
  } catch {
    return null;
  }
}
