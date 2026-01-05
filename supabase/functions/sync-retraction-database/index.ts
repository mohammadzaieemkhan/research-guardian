import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Papa from "https://esm.sh/papaparse@5.4.1";

declare const EdgeRuntime: {
  waitUntil(promise: Promise<unknown>): void;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GITLAB_PROJECT = 'crossref/retraction-watch-data';
const GITLAB_BRANCH = 'main';
const GITLAB_FILE_PATH = 'retraction_watch.csv';

// CSV download URL (this file exists in the repo)
const GITLAB_CSV_URL = `https://gitlab.com/${GITLAB_PROJECT}/-/raw/${GITLAB_BRANCH}/${GITLAB_FILE_PATH}`;

// GitLab API URL to fetch latest commit SHA for the file (used as the "version" for incremental sync)
const GITLAB_COMMITS_API_URL = `https://gitlab.com/api/v4/projects/${encodeURIComponent(GITLAB_PROJECT)}/repository/commits?path=${encodeURIComponent(GITLAB_FILE_PATH)}&ref_name=${encodeURIComponent(GITLAB_BRANCH)}&per_page=1`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function performSync(runId: string, forceFullSync: boolean) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const updateProgress = async (updates: Record<string, unknown>) => {
    await supabase.from('retraction_sync_runs').update(updates).eq('id', runId);
  };

  const fail = async (msg: string) => {
    console.error(`[${runId}] FAILED: ${msg}`);
    await updateProgress({ status: 'failed', error_message: msg, finished_at: new Date().toISOString() });
  };

  try {
    console.log(`[${runId}] Starting sync (forceFullSync=${forceFullSync})...`);

    // GitLab raw URLs can behave inconsistently for metadata requests.
    // Instead, use the GitLab API to get the latest commit SHA for this file.
    // That SHA is a stable "version" we can store to skip re-sync when nothing changed.
    const commitRes = await fetch(GITLAB_COMMITS_API_URL, {
      headers: { Accept: 'application/json' },
    });

    if (!commitRes.ok) {
      return fail(`Commit metadata request failed: ${commitRes.status}`);
    }

    const commits = (await commitRes.json()) as Array<{
      id?: string;
      committed_date?: string;
      created_at?: string;
    }>;

    const remoteCommit = commits?.[0]?.id ?? null;
    const remoteCommitDate = commits?.[0]?.committed_date ?? commits?.[0]?.created_at ?? null;

    if (!remoteCommit) {
      return fail('Commit metadata missing for CSV file');
    }

    // Fetch last known state
    const { data: state } = await supabase
      .from('retraction_source_state')
      .select('*')
      .eq('source_url', GITLAB_CSV_URL)
      .maybeSingle();

    const unchanged = !forceFullSync && state?.etag === remoteCommit;

    if (unchanged) {
      console.log(`[${runId}] Remote CSV unchanged. Skipping download.`);
      // Get current count
      const { count } = await supabase.from('retractions').select('*', { count: 'exact', head: true });
      await updateProgress({
        status: 'completed',
        processed_count: count ?? 0,
        finished_at: new Date().toISOString(),
      });
      return;
    }

    console.log(`[${runId}] Downloading CSV from GitLab...`);
    const csvRes = await fetch(GITLAB_CSV_URL);
    if (!csvRes.ok) {
      return fail(`Failed to fetch CSV: ${csvRes.status}`);
    }

    const csvText = await csvRes.text();
    console.log(`[${runId}] CSV downloaded (${(csvText.length / 1024 / 1024).toFixed(2)} MB). Parsing...`);

    const parsed = Papa.parse<Record<string, string | undefined>>(csvText, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h: string) => h.trim(),
    });

    const allRows = (parsed.data ?? []).map(mapCsvRow).filter((r): r is Record<string, unknown> => Boolean(r));
    console.log(`[${runId}] Parsed ${allRows.length} rows.`);

    const batchSize = 1000;
    const totalBatches = Math.ceil(allRows.length / batchSize);
    let processed = 0;
    let failed = 0;

    for (let i = 0; i < allRows.length; i += batchSize) {
      const batch = allRows.slice(i, i + batchSize);
      const batchNo = Math.floor(i / batchSize) + 1;

      // Upsert with retry
      let success = false;
      for (let attempt = 1; attempt <= 4; attempt++) {
        const { error } = await supabase
          .from('retractions')
          .upsert(batch, { onConflict: 'record_id', ignoreDuplicates: false });

        if (!error) {
          success = true;
          break;
        }

        const msg = (error.message ?? '').toLowerCase();
        const transient = msg.includes('timeout') || msg.includes('520');
        if (!transient) {
          console.error(`[${runId}] Batch ${batchNo} permanent error: ${error.message}`);
          break;
        }
        console.warn(`[${runId}] Batch ${batchNo} transient error (attempt ${attempt}): ${error.message}`);
        await sleep(500 * attempt);
      }

      if (success) {
        processed += batch.length;
      } else {
        failed += batch.length;
      }

      const shouldUpdate = batchNo === 1 || batchNo === totalBatches || batchNo % 5 === 0;
      if (shouldUpdate) {
        await updateProgress({
          processed_count: processed,
          failed_count: failed,
          batch_number: batchNo,
          total_batches: totalBatches,
        });
      }

      if (batchNo % 20 === 0) {
        console.log(`[${runId}] Progress: batch ${batchNo}/${totalBatches}, processed=${processed}, failed=${failed}`);
      }
    }

    // Save source state for next time (store commit SHA as "etag")
    await supabase.from('retraction_source_state').upsert(
      {
        source_url: GITLAB_CSV_URL,
        etag: remoteCommit,
        last_modified: remoteCommitDate,
        content_length: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'source_url' },
    );

    console.log(`[${runId}] Sync complete: ${processed} upserted, ${failed} failed`);
    await updateProgress({
      status: 'completed',
      processed_count: processed,
      failed_count: failed,
      finished_at: new Date().toISOString(),
    });
  } catch (e) {
    await fail(e instanceof Error ? e.message : String(e));
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !supabaseKey) throw new Error('Missing Supabase config');

    const supabase = createClient(supabaseUrl, supabaseKey);
    const url = new URL(req.url);

    let body: Record<string, unknown> | null = null;
    if (req.method !== 'GET') {
      try {
        body = await req.json();
      } catch {
        body = null;
      }
    }

    const action = (body?.action as string) ?? url.searchParams.get('action') ?? undefined;
    const runId = (body?.runId as string) ?? url.searchParams.get('runId') ?? undefined;
    const forceFullSync = body?.force === true;

    // Status check
    if (action === 'status') {
      if (!runId) {
        return new Response(JSON.stringify({ error: true, message: 'Missing runId' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data, error } = await supabase.from('retraction_sync_runs').select('*').eq('id', runId).single();
      if (error) {
        return new Response(JSON.stringify({ error: true, message: error.message }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ success: true, ...data }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Prevent concurrent runs
    const { data: existing } = await supabase
      .from('retraction_sync_runs')
      .select('id')
      .eq('status', 'running')
      .limit(1)
      .maybeSingle();

    if (existing?.id) {
      return new Response(
        JSON.stringify({ success: true, message: 'A sync is already running', runId: existing.id }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Create run
    const newRunId = crypto.randomUUID();
    const { error: insertErr } = await supabase.from('retraction_sync_runs').insert({ id: newRunId, status: 'running' });
    if (insertErr) throw new Error(`Failed to create run: ${insertErr.message}`);

    EdgeRuntime.waitUntil(performSync(newRunId, forceFullSync));

    return new Response(
      JSON.stringify({ success: true, message: 'Sync started', runId: newRunId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (e) {
    console.error('Sync error:', e);
    return new Response(
      JSON.stringify({ error: true, message: e instanceof Error ? e.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

type CsvRow = Record<string, string | undefined>;

function get(row: CsvRow, ...keys: string[]): string | null {
  for (const k of keys) {
    const v = row[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

function parseBool(v: string | null): boolean | null {
  if (!v) return null;
  const lower = v.toLowerCase();
  if (['true', '1', 'yes', 'y'].includes(lower)) return true;
  if (['false', '0', 'no', 'n'].includes(lower)) return false;
  return null;
}

function parseDate(v: string | null): string | null {
  if (!v) return null;
  try {
    let d = new Date(v);
    if (isNaN(d.getTime())) {
      const parts = v.split(/[\/\-]/).map((p) => parseInt(p.trim(), 10));
      if (parts.length === 3) {
        const [a, b, c] = parts;
        d = a > 1000 ? new Date(a, b - 1, c) : new Date(c, a - 1, b);
      }
    }
    return isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
  } catch {
    return null;
  }
}

function mapCsvRow(row: CsvRow): Record<string, unknown> | null {
  const recordId = get(row, 'Record ID', 'RecordID', 'record_id');
  const title = get(row, 'Title', 'title');
  if (!recordId && !title) return null;

  return {
    record_id: recordId,
    title,
    subject: get(row, 'Subject', 'subject'),
    institution: get(row, 'Institution', 'institution'),
    journal: get(row, 'Journal', 'journal'),
    publisher: get(row, 'Publisher', 'publisher'),
    country: get(row, 'Country', 'country'),
    author: get(row, 'Author', 'author'),
    urls: get(row, 'URLS', 'URLs', 'urls', 'URL'),
    article_type: get(row, 'ArticleType', 'Article Type', 'article_type'),
    retraction_date: parseDate(get(row, 'RetractionDate', 'Retraction Date', 'retraction_date')),
    retraction_doi: get(row, 'RetractionDOI', 'Retraction DOI', 'retraction_doi'),
    retraction_pubmed_id: get(row, 'RetractionPubMedID', 'Retraction PubMed ID', 'retraction_pubmed_id'),
    original_paper_date: parseDate(get(row, 'OriginalPaperDate', 'Original Paper Date', 'original_paper_date')),
    original_paper_doi: get(row, 'OriginalPaperDOI', 'Original Paper DOI', 'original_paper_doi'),
    original_paper_pubmed_id: get(row, 'OriginalPaperPubMedID', 'Original Paper PubMed ID', 'original_paper_pubmed_id'),
    retraction_nature: get(row, 'RetractionNature', 'Retraction Nature', 'retraction_nature'),
    reason: get(row, 'Reason', 'reason'),
    paywalled: parseBool(get(row, 'Paywalled', 'paywalled')),
    notes: get(row, 'Notes', 'notes'),
  };
}
