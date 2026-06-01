import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Basic manual env parser
function loadEnv() {
  const envPath = path.join(__dirname, '../.env');
  if (!fs.existsSync(envPath)) {
    console.error('.env file not found!');
    return {};
  }
  const content = fs.readFileSync(envPath, 'utf8');
  const env = {};
  content.split('\n').forEach(line => {
    const parts = line.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const val = parts.slice(1).join('=').trim();
      if (key && !key.startsWith('#')) {
        env[key] = val.replace(/(^["']|["']$)/g, '').trim(); // strip quotes
      }
    }
  });
  return env;
}

async function test() {
  const env = loadEnv();
  const serpApiKey = env.SERP_API_KEY;
  const scholarId = '_PmtOfIAAAAJ';

  console.log('=== Diagnostic SerpAPI Test ===');
  console.log(`Loaded Key: "${serpApiKey ? serpApiKey.slice(0, 5) + '...' + serpApiKey.slice(-5) : 'None'}"`);
  console.log(`Querying profile ID: "${scholarId}"...`);

  if (!serpApiKey || serpApiKey === 'YOUR_SERP_API_KEY') {
    console.log('❌ Error: SERP_API_KEY is not configured or is the default placeholder!');
    return;
  }

  const url = `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${scholarId}&api_key=${serpApiKey}`;
  try {
    const response = await fetch(url);
    console.log(`HTTP Status: ${response.status} ${response.statusText}`);
    
    const data = await response.json();
    if (data.error) {
      console.log('❌ SerpAPI returned an error:', data.error);
    } else {
      console.log('✅ Success! Scholar Profile found:');
      console.log(`   Name: ${data.author?.name}`);
      console.log(`   Affiliation: ${data.author?.affiliations}`);
      console.log(`   Citations: ${data.cited_by?.table?.[0]?.citations?.all}`);
      console.log(`   Publications found: ${data.articles?.length || 0}`);
    }
  } catch (err) {
    console.error('❌ Network request failed:', err);
  }
}

test();
