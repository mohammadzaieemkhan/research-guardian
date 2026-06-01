import { pool } from '../server/db.js';

async function check() {
  console.log('=== Checking Local PostgreSQL Database ===');
  try {
    const { rows: dbCheck } = await pool.query("SELECT 1 FROM pg_database WHERE datname = 'research_guardian'");
    if (dbCheck.length === 0) {
      console.log('❌ Error: The database "research_guardian" does not exist yet! Please run "npm run db:init" first.');
      process.exit(0);
    }

    const { rows: countRows } = await pool.query('SELECT COUNT(*) as count FROM retractions');
    const count = parseInt(countRows[0].count, 10);
    
    console.log(`✅ Database connected successfully!`);
    console.log(`📊 Number of records in your "retractions" table: ${count.toLocaleString()}`);
    
    if (count === 0) {
      console.log('\n⚠️ Notice: Your database is currently EMPTY! This is why no retractions are being found.');
      console.log('👉 To fix this, please start the server with "npm run dev", go to the "Sync Database" tab in your web browser, and click the Sync button to load the records from your local CSV file!');
    } else {
      console.log('\n✅ Your database is populated! Let\'s test if retraction matches work.');
    }
  } catch (err) {
    console.error('❌ Error connecting to database:', err.message);
  } finally {
    await pool.end();
  }
}

check();
