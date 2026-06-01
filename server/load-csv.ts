/**
 * load-csv.ts
 * 
 * Standalone script to directly load the Retraction Watch CSV file
 * from the path specified in .env (RETRACTION_CSV_PATH) into the
 * local PostgreSQL research_guardian database.
 * 
 * Run with: npm run db:load-csv
 */

import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { Pool } from 'pg';
import Papa from 'papaparse';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || '',
  port: parseInt(process.env.PGPORT || '5432', 10),
  database: process.env.PGDATABASE || 'research_guardian',
  max: 10,
});

const csvPath = process.env.RETRACTION_CSV_PATH || 'C:\\Users\\Mohammad Zaieem Khan\\Music\\RIS\\retraction_watch.csv';

function parseDate(v: string | null): string | null {
  if (!v) return null;
  try {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
  } catch {
    return null;
  }
}

function parseBool(v: string | null): boolean | null {
  if (!v) return null;
  const lower = v.toLowerCase();
  if (['true', '1', 'yes', 'y'].includes(lower)) return true;
  if (['false', '0', 'no', 'n'].includes(lower)) return false;
  return null;
}

function getVal(row: Record<string, string>, ...keys: string[]): string | null {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim()) {
      return String(row[k]).trim();
    }
  }
  return null;
}

async function main() {
  console.log('\n========================================');
  console.log('  Retraction Watch CSV Loader');
  console.log('========================================\n');

  if (!fs.existsSync(csvPath)) {
    console.error(`❌ CSV file not found at: ${csvPath}`);
    console.error('Please update RETRACTION_CSV_PATH in your .env file.');
    process.exit(1);
  }

  console.log(`📂 Reading CSV from: ${csvPath}`);
  const fileSizeMB = (fs.statSync(csvPath).size / 1024 / 1024).toFixed(2);
  console.log(`📏 File size: ${fileSizeMB} MB`);

  const csvContent = fs.readFileSync(csvPath, 'utf-8');
  console.log('✅ File read successfully. Parsing...');

  const parsed = Papa.parse<Record<string, string>>(csvContent, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const rows = parsed.data;
  console.log(`📊 Parsed ${rows.length.toLocaleString()} rows.\n`);

  if (parsed.errors.length > 0) {
    console.warn(`⚠️  Parse warnings: ${parsed.errors.length} (continuing anyway)`);
  }

  // Print detected column headers
  const headers = parsed.meta.fields || [];
  console.log('📋 Detected columns:', headers.join(', '));
  console.log();

  // Connect to PostgreSQL
  console.log('🔌 Connecting to PostgreSQL...');
  const client = await pool.connect();
  
  try {
    // Verify the retractions table exists
    const tableCheck = await client.query(
      "SELECT to_regclass('public.retractions') AS tbl"
    );
    if (!tableCheck.rows[0].tbl) {
      console.error('❌ The "retractions" table does not exist. Run "npm run db:init" first.');
      process.exit(1);
    }

    console.log('✅ Connected to PostgreSQL. Starting insert...\n');

    const batchSize = 250;
    const totalBatches = Math.ceil(rows.length / batchSize);
    let successCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    const startTime = Date.now();

    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const batchNum = Math.floor(i / batchSize) + 1;

      const promises = batch.map(async (row) => {
        const recordId = getVal(row, 'Record ID', 'RecordID', 'record_id');
        const title = getVal(row, 'Title', 'title');

        if (!recordId && !title) {
          skippedCount++;
          return;
        }

        const mapped = {
          record_id: recordId,
          title,
          subject: getVal(row, 'Subject', 'subject'),
          institution: getVal(row, 'Institution', 'institution'),
          journal: getVal(row, 'Journal', 'journal'),
          publisher: getVal(row, 'Publisher', 'publisher'),
          country: getVal(row, 'Country', 'country'),
          author: getVal(row, 'Author', 'author'),
          urls: getVal(row, 'URLS', 'URLs', 'urls', 'URL'),
          article_type: getVal(row, 'ArticleType', 'Article Type', 'article_type'),
          retraction_date: parseDate(getVal(row, 'RetractionDate', 'Retraction Date', 'retraction_date')),
          retraction_doi: getVal(row, 'RetractionDOI', 'Retraction DOI', 'retraction_doi'),
          retraction_pubmed_id: getVal(row, 'RetractionPubMedID', 'Retraction PubMed ID', 'retraction_pubmed_id'),
          original_paper_date: parseDate(getVal(row, 'OriginalPaperDate', 'Original Paper Date', 'original_paper_date')),
          original_paper_doi: getVal(row, 'OriginalPaperDOI', 'Original Paper DOI', 'original_paper_doi'),
          original_paper_pubmed_id: getVal(row, 'OriginalPaperPubMedID', 'Original Paper PubMed ID', 'original_paper_pubmed_id'),
          retraction_nature: getVal(row, 'RetractionNature', 'Retraction Nature', 'retraction_nature'),
          reason: getVal(row, 'Reason', 'reason'),
          paywalled: parseBool(getVal(row, 'Paywalled', 'paywalled')),
          notes: getVal(row, 'Notes', 'notes'),
        };

        try {
          if (mapped.record_id) {
            // Use upsert if we have a record_id
            await client.query(`
              INSERT INTO retractions (
                record_id, title, subject, institution, journal, publisher, country, author, urls,
                article_type, retraction_date, retraction_doi, retraction_pubmed_id,
                original_paper_date, original_paper_doi, original_paper_pubmed_id,
                retraction_nature, reason, paywalled, notes
              )
              VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
              ON CONFLICT (record_id) DO UPDATE SET
                title = EXCLUDED.title,
                subject = EXCLUDED.subject,
                institution = EXCLUDED.institution,
                journal = EXCLUDED.journal,
                publisher = EXCLUDED.publisher,
                country = EXCLUDED.country,
                author = EXCLUDED.author,
                urls = EXCLUDED.urls,
                article_type = EXCLUDED.article_type,
                retraction_date = EXCLUDED.retraction_date,
                retraction_doi = EXCLUDED.retraction_doi,
                retraction_pubmed_id = EXCLUDED.retraction_pubmed_id,
                original_paper_date = EXCLUDED.original_paper_date,
                original_paper_doi = EXCLUDED.original_paper_doi,
                original_paper_pubmed_id = EXCLUDED.original_paper_pubmed_id,
                retraction_nature = EXCLUDED.retraction_nature,
                reason = EXCLUDED.reason,
                paywalled = EXCLUDED.paywalled,
                notes = EXCLUDED.notes
            `, [
              mapped.record_id, mapped.title, mapped.subject, mapped.institution, mapped.journal,
              mapped.publisher, mapped.country, mapped.author, mapped.urls, mapped.article_type,
              mapped.retraction_date, mapped.retraction_doi, mapped.retraction_pubmed_id, mapped.original_paper_date,
              mapped.original_paper_doi, mapped.original_paper_pubmed_id, mapped.retraction_nature, mapped.reason,
              mapped.paywalled, mapped.notes,
            ]);
          } else {
            // No record_id — insert without conflict clause
            await client.query(`
              INSERT INTO retractions (
                title, subject, institution, journal, publisher, country, author, urls,
                article_type, retraction_date, retraction_doi, retraction_pubmed_id,
                original_paper_date, original_paper_doi, original_paper_pubmed_id,
                retraction_nature, reason, paywalled, notes
              )
              VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
            `, [
              mapped.title, mapped.subject, mapped.institution, mapped.journal,
              mapped.publisher, mapped.country, mapped.author, mapped.urls, mapped.article_type,
              mapped.retraction_date, mapped.retraction_doi, mapped.retraction_pubmed_id, mapped.original_paper_date,
              mapped.original_paper_doi, mapped.original_paper_pubmed_id, mapped.retraction_nature, mapped.reason,
              mapped.paywalled, mapped.notes,
            ]);
          }
          successCount++;
        } catch (err: any) {
          failedCount++;
          // Only log first few failures
          if (failedCount <= 5) {
            console.warn(`  ⚠️  Insert failed for record_id=${mapped.record_id}: ${err.message}`);
          }
        }
      });

      await Promise.all(promises);

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      const pct = Math.round(((i + batch.length) / rows.length) * 100);
      process.stdout.write(
        `\r  Batch ${batchNum}/${totalBatches} | ${(i + batch.length).toLocaleString()}/${rows.length.toLocaleString()} rows | ${pct}% | ${elapsed}s elapsed`
      );
    }

    console.log('\n');

    const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log('========================================');
    console.log(`✅ Load complete in ${totalTime} seconds!`);
    console.log(`   Records inserted/updated: ${successCount.toLocaleString()}`);
    console.log(`   Records skipped (empty):  ${skippedCount.toLocaleString()}`);
    console.log(`   Records failed:           ${failedCount.toLocaleString()}`);
    console.log('========================================\n');
    console.log('The retraction module is now ready to use. Restart the server and run an analysis!');

  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('\n❌ Fatal error:', err.message);
  process.exit(1);
});
