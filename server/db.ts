import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env from project root
dotenv.config({ path: path.join(__dirname, '../.env') });

const host = process.env.PGHOST || 'localhost';
const user = process.env.PGUSER || 'postgres';
const password = process.env.PGPASSWORD || '';
const port = parseInt(process.env.PGPORT || '5432', 10);
const database = process.env.PGDATABASE || 'research_guardian';

// Dedicated pool for application queries connecting to the target database
export const pool = new Pool({
  host,
  user,
  password,
  port,
  database,
});

// Helper for quick single-query execution
export const query = (text: string, params?: any[]) => pool.query(text, params);
