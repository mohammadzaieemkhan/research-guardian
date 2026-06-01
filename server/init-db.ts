import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const host = process.env.PGHOST || 'localhost';
const user = process.env.PGUSER || 'postgres';
const password = process.env.PGPASSWORD || '';
const port = parseInt(process.env.PGPORT || '5432', 10);
const database = process.env.PGDATABASE || 'research_guardian';

async function init() {
  console.log('=== Starting PostgreSQL Database Initialization ===');
  console.log(`Connecting to postgres default database (host: ${host}:${port}, user: ${user}) to check if target database exists...`);
  
  const client = new Client({
    host,
    user,
    password,
    port,
    database: 'postgres',
  });

  try {
    await client.connect();
    
    // Check if the database exists
    const dbCheck = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [database]);
    if (dbCheck.rows.length === 0) {
      console.log(`Database "${database}" does not exist. Creating it now...`);
      // CREATE DATABASE cannot run in a transaction block
      await client.query(`CREATE DATABASE "${database}"`);
      console.log(`Database "${database}" created successfully.`);
    } else {
      console.log(`Database "${database}" already exists.`);
    }
  } catch (err) {
    console.error('Error during database verification or creation:', err);
    console.error('Please ensure your PostgreSQL server is running and the username/password in .env are correct.');
    process.exit(1);
  } finally {
    await client.end();
  }

  console.log(`\nConnecting directly to target database "${database}" to configure schemas...`);
  const targetClient = new Client({
    host,
    user,
    password,
    port,
    database,
  });

  try {
    await targetClient.connect();

    // Enable crypto extension for gen_random_uuid()
    console.log('Enabling pgcrypto extension...');
    await targetClient.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

    console.log('Creating "retractions" table...');
    await targetClient.query(`
      CREATE TABLE IF NOT EXISTS retractions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        article_type TEXT,
        author TEXT,
        author_search_terms TEXT[],
        country TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        institution TEXT,
        journal TEXT,
        notes TEXT,
        original_paper_date DATE,
        original_paper_doi TEXT,
        original_paper_pubmed_id TEXT,
        paywalled BOOLEAN,
        publisher TEXT,
        reason TEXT,
        record_id TEXT UNIQUE,
        retraction_date DATE,
        retraction_doi TEXT,
        retraction_nature TEXT,
        retraction_pubmed_id TEXT,
        subject TEXT,
        title TEXT,
        urls TEXT
      )
    `);

    console.log('Creating "retraction_source_state" table...');
    await targetClient.query(`
      CREATE TABLE IF NOT EXISTS retraction_source_state (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        content_length INT,
        etag TEXT,
        source_url TEXT UNIQUE,
        last_modified TEXT,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('Creating "retraction_sync_runs" table...');
    await targetClient.query(`
      CREATE TABLE IF NOT EXISTS retraction_sync_runs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        batch_number INT DEFAULT 0,
        error_message TEXT,
        failed_count INT DEFAULT 0,
        finished_at TIMESTAMP WITH TIME ZONE,
        processed_count INT DEFAULT 0,
        started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'running',
        total_batches INT DEFAULT 0
      )
    `);

    console.log('Creating indexes for optimal performance...');
    await targetClient.query('CREATE INDEX IF NOT EXISTS idx_retractions_author ON retractions (author)');
    await targetClient.query('CREATE INDEX IF NOT EXISTS idx_retractions_doi ON retractions (original_paper_doi)');
    await targetClient.query('CREATE INDEX IF NOT EXISTS idx_retractions_pubmed ON retractions (original_paper_pubmed_id)');

    console.log('\n=== PostgreSQL Database Setup Completed Successfully! ===');
    console.log('You can now open pgAdmin 4 to view and query the tables under the "research_guardian" database.');
  } catch (err) {
    console.error('Error during table/index schema setup:', err);
    process.exit(1);
  } finally {
    await targetClient.end();
  }
}

init();
