import * as fs from 'fs';
import * as path from 'path';
import Papa from 'papaparse';

async function verify() {
  const csvPath = "C:\\Users\\Mohammad Zaieem Khan\\Music\\RIS\\retraction_watch.csv";
  
  console.log('=== Verifying Local CSV File ===');
  console.log(`Checking path: "${csvPath}"...`);
  
  if (!fs.existsSync(csvPath)) {
    console.error(`❌ Error: CSV file does not exist at "${csvPath}". Please check the spelling or path!`);
    return;
  }
  
  console.log('✅ File exists! Reading headers...');
  
  // Read first 2KB to parse the headers quickly
  const fd = fs.openSync(csvPath, 'r');
  const buffer = Buffer.alloc(4096);
  fs.readSync(fd, buffer, 0, 4096, 0);
  fs.closeSync(fd);
  
  const text = buffer.toString('utf-8');
  
  const parsed = Papa.parse(text, {
    header: true,
    preview: 2
  });
  
  console.log('\nParsed Column Headers inside your CSV:');
  console.log(parsed.meta.fields);
  
  console.log('\nSample Row Data:');
  console.log(parsed.data[0]);
}

verify();
