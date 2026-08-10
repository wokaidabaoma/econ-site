const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SHEETS_URL =
  'https://docs.google.com/spreadsheets/d/1kINLW00e-oPJB-a0M-kejB6PrGAhrKukuBViAHqxyPc/export?format=csv&gid=0&single=true&output=csv';
const OUTPUT_PATH = path.join(__dirname, '../public/data/programs.json');

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current); current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function parseCSV(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim());
  const headers = parseCSVLine(lines[0]).map(h => h.trim());
  return lines.slice(1).map(line => {
    const values = parseCSVLine(line);
    const obj = {};
    headers.forEach((h, i) => {
      const raw = values[i] !== undefined ? String(values[i]).trim() : '';
      obj[h] = raw !== '' && !isNaN(raw) ? Number(raw) : raw;
    });
    return obj;
  }).filter(obj => Object.values(obj).some(v => v !== '' && v !== null && v !== undefined));
}

function main() {
  console.log('Fetching program data from Google Sheets...');
  const dir = path.dirname(OUTPUT_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  try {
    const csvText = execSync(`curl -sL "${SHEETS_URL}"`, { maxBuffer: 10 * 1024 * 1024 }).toString();

    if (!csvText || csvText.includes('<html>') || csvText.length < 100) {
      throw new Error('Invalid response (got HTML or empty body)');
    }

    const data = parseCSV(csvText);
    if (data.length === 0) throw new Error('Parsed 0 records');

    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(data));
    console.log(`Done: ${data.length} records -> public/data/programs.json`);
  } catch (err) {
    console.error('Fetch failed:', err.message);
    if (fs.existsSync(OUTPUT_PATH)) {
      console.log('Using existing cached programs.json as fallback');
    } else {
      console.error('No fallback available');
      process.exit(1);
    }
  }
}

main();
