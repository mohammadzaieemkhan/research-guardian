import express from 'express';
import cors from 'cors';
import multer from 'multer';
import Papa from 'papaparse';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { pool } from './db';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environmental configuration
dotenv.config({ path: path.join(__dirname, '../.env') });

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS for frontend Vite application
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Info', 'apikey'],
}));

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// Setup multer for local file uploads
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const upload = multer({ dest: uploadDir });

// Custom matching helper constants
const NORMAL_RATE = 8;
const ELEVATED_RATE = 15;
const SUSPICIOUS_RATE = 25;
const EXTREME_RATE = 40;

// Helper functions for scoring and names matching
function normalizeDOI(doi: string): string {
  if (!doi) return '';
  return doi.toLowerCase().replace(/^https?:\/\/doi\.org\//i, '').trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function jaroWinkler(s1: string, s2: string): number {
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  const len1 = s1.length;
  const len2 = s2.length;
  const matchWindow = Math.floor(Math.max(len1, len2) / 2) - 1;

  const s1Matches = new Array(len1).fill(false);
  const s2Matches = new Array(len2).fill(false);

  let matches = 0;
  let transpositions = 0;

  for (let i = 0; i < len1; i++) {
    const start = Math.max(0, i - matchWindow);
    const end = Math.min(i + matchWindow + 1, len2);
    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = true;
      s2Matches[j] = true;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0;

  let k = 0;
  for (let i = 0; i < len1; i++) {
    if (!s1Matches[i]) continue;
    while (!s2Matches[k]) k++;
    if (s1[i] !== s2[k]) transpositions++;
    k++;
  }

  const jaro = (matches / len1 + matches / len2 + (matches - transpositions / 2) / matches) / 3;
  let prefix = 0;
  for (let i = 0; i < Math.min(4, Math.min(len1, len2)); i++) {
    if (s1[i] === s2[i]) prefix++;
    else break;
  }
  return jaro + prefix * 0.1 * (1 - jaro);
}

function soundex(s: string): string {
  if (!s) return '';
  const a = s.toUpperCase().split('');
  const firstLetter = a[0];
  const codes: { [key: string]: string } = {
    A: '', E: '', I: '', O: '', U: '', H: '', W: '', Y: '',
    B: '1', F: '1', P: '1', V: '1',
    C: '2', G: '2', J: '2', K: '2', Q: '2', S: '2', X: '2', Z: '2',
    D: '3', T: '3',
    L: '4',
    M: '5', N: '5',
    R: '6'
  };

  let result = firstLetter;
  let prevCode = codes[firstLetter] || '';

  for (let i = 1; i < a.length && result.length < 4; i++) {
    const code = codes[a[i]] || '';
    if (code && code !== prevCode) {
      result += code;
      prevCode = code;
    }
  }
  return (result + '000').slice(0, 4);
}

const TITLE_PATTERN = /\b(dr|mr|mrs|ms|miss|prof|professor)\.?\b/gi;
const PAREN_CONTENT = /\([^)]*\)/g;

function normalizeAscii(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z\s,'-]/g, ' ')
    .toLowerCase();
}

function sanitizeName(raw: string): string {
  if (!raw) return '';
  let cleaned = raw.replace(PAREN_CONTENT, ' ');
  cleaned = cleaned.replace(TITLE_PATTERN, ' ');
  return cleaned.replace(/\s+/g, ' ').trim();
}

function parseName(raw: string) {
  if (!raw) return null;
  const cleaned = normalizeAscii(sanitizeName(raw)).replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  const hasComma = cleaned.includes(',');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const first = hasComma && tokens.length > 1 ? tokens[1] : tokens[0];
  const last = hasComma ? tokens[0] : tokens[tokens.length - 1];
  return { first, last, tokens };
}

function getSeverityMultiplier(reason: string | undefined): number {
  if (!reason) return 1.0;
  const lowerReason = reason.toLowerCase();
  if (lowerReason.includes('fabrication') || lowerReason.includes('falsification')) return 1.5;
  if (lowerReason.includes('plagiarism')) return 1.3;
  if (lowerReason.includes('duplicate') || lowerReason.includes('overlap')) return 1.1;
  if (lowerReason.includes('error') || lowerReason.includes('mistake')) return 0.5;
  if (lowerReason.includes('administrative') || lowerReason.includes('editorial')) return 0.3;
  return 1.0;
}

function getAuthorPositionPenalty(researcherName: string, authorField: string | undefined): number {
  if (!authorField) return 15;
  const authors = authorField.split(/[,;]/).map(a => a.trim()).filter(a => a.length > 0);
  if (authors.length === 0) return 15;

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, '').trim();
  const researcherNorm = normalize(researcherName);

  for (let i = 0; i < authors.length; i++) {
    const authorNorm = normalize(authors[i]);
    const nameParts = researcherNorm.split(' ').filter(p => p.length > 1);
    const matchCount = nameParts.filter(part => authorNorm.includes(part)).length;

    if (matchCount >= 2) {
      if (i === 0 || i === authors.length - 1) {
        return 25;
      }
      return 10;
    }
  }
  return 10;
}

// -------------------------------------------------------------
// API Endpoints
// -------------------------------------------------------------

/**
 * Endpoint for backward-compatible frontend query building
 * translates a client-side supabase query into local PostgreSQL.
 */
app.post('/api/query', async (req, res) => {
  const { tableName, selectFields, ilikeField, ilikeValue, orderField, orderAscending, limitVal } = req.body;

  try {
    if (tableName !== 'retractions') {
      return res.status(400).json({ error: 'Only query on retractions table is supported' });
    }

    let queryText = 'SELECT ';
    
    // Sanitize and select specific columns
    if (!selectFields || selectFields === '*') {
      queryText += '*';
    } else {
      const allowedColumns = ['id', 'title', 'journal', 'author', 'institution', 'country', 'reason', 'retraction_date', 'urls', 'original_paper_doi', 'original_paper_pubmed_id', 'paywalled', 'notes'];
      const columns = selectFields.split(',').map((f: string) => f.trim()).filter((f: string) => allowedColumns.includes(f));
      queryText += columns.length > 0 ? columns.map((c: string) => `"${c}"`).join(', ') : '*';
    }

    queryText += ' FROM retractions';
    const params: any[] = [];

    if (ilikeField && ilikeValue) {
      // In Supabase, ilike might have wildcards like %term%
      queryText += ` WHERE "${ilikeField}" ILIKE $1`;
      params.push(ilikeValue);
    }

    if (orderField) {
      const direction = orderAscending !== false ? 'ASC' : 'DESC';
      queryText += ` ORDER BY "${orderField}" ${direction}`;
    }

    if (limitVal) {
      queryText += ` LIMIT ${parseInt(limitVal, 10)}`;
    }

    const { rows } = await pool.query(queryText, params);
    res.json(rows);
  } catch (err: any) {
    console.error('Database query error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Endpoint for analyzing researcher details using SerpAPI and matching retractions watchers
 */
app.post('/api/analyze-researcher', async (req, res) => {
  try {
    const { type, value, selectedScholarId, skipRetractionCheck, confirmedRetractions } = req.body;

    console.log(`[Local API] Analyzing researcher: type=${type}, value=${value}`);

    const serpApiKey = process.env.SERP_API_KEY;
    if (!serpApiKey) {
      return res.status(500).json({
        error: true,
        message: 'SERP_API_KEY is not configured in your local .env file. Please add it to perform Google Scholar searches.',
        code: 'MISSING_API_KEY'
      });
    }

    let scholarId = selectedScholarId || '';
    if (!scholarId) {
      if (type === 'url') {
        const match = value.match(/user=([^&]+)/);
        scholarId = match ? match[1] : '';
      } else if (type === 'scholar_id') {
        scholarId = value;
      }
    }

    if (!scholarId) {
      return res.status(400).json({
        error: true,
        message: 'Invalid input. Please provide a valid Google Scholar URL or ID.',
        code: 'INVALID_INPUT'
      });
    }

    // 1. Fetch Author Profile from SerpAPI
    console.log(`[SerpAPI] Fetching profile for ID: ${scholarId}...`);
    
    if (serpApiKey === 'YOUR_SERP_API_KEY' || !serpApiKey.trim()) {
      return res.status(403).json({
        error: true,
        message: 'Your Google Scholar API key (SerpAPI) is currently configured as a placeholder. Please open your local .env file, sign up at serpapi.com, and paste your active key into the SERP_API_KEY field.',
        code: 'INVALID_API_KEY'
      });
    }

    const authorUrl = `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${scholarId}&api_key=${serpApiKey}`;
    const authorResponse = await fetch(authorUrl);

    if (!authorResponse.ok) {
      if (authorResponse.status === 429) {
        return res.status(429).json({
          error: true,
          message: 'Google Scholar API rate limit reached. Please wait a moment and try again.',
          code: 'RATE_LIMIT'
        });
      }
      if (authorResponse.status === 401 || authorResponse.status === 403) {
        return res.status(403).json({
          error: true,
          message: 'Your Google Scholar API key (SerpAPI) is invalid or inactive. Please verify the SERP_API_KEY in your local .env file.',
          code: 'INVALID_API_KEY'
        });
      }
      return res.status(404).json({
        error: true,
        message: 'Researcher profile not found on Google Scholar. Verify the URL or ID.',
        code: 'NOT_FOUND'
      });
    }

    const authorData: any = await authorResponse.json();
    if (authorData.error) {
      const errMsg = String(authorData.error).toLowerCase();
      if (errMsg.includes('api key') || errMsg.includes('invalid key') || errMsg.includes('unauthorized')) {
        return res.status(403).json({
          error: true,
          message: 'Your Google Scholar API key (SerpAPI) is invalid or inactive. Please verify the SERP_API_KEY in your local .env file.',
          code: 'INVALID_API_KEY'
        });
      }
      return res.status(404).json({
        error: true,
        message: `Google Scholar profile lookup failed: ${authorData.error}`,
        code: 'NOT_FOUND'
      });
    }

    const name = authorData.author?.name || 'Unknown Researcher';
    const affiliation = authorData.author?.affiliations || '';
    const citations = authorData.cited_by?.table?.[0]?.citations?.all || 0;
    const hIndex = authorData.cited_by?.table?.[1]?.h_index?.all || 0;

    // 2. Paginate & Fetch All Articles
    console.log('[SerpAPI] Fetching publication list...');
    const allArticles: any[] = [];
    let start = 0;
    const pageSize = 100;
    let hasMore = true;

    while (hasMore) {
      const citationsUrl = `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${scholarId}&view_op=list_works&start=${start}&num=${pageSize}&api_key=${serpApiKey}`;
      const citationsResponse = await fetch(citationsUrl);

      if (!citationsResponse.ok) {
        break;
      }

      const citationsData: any = await citationsResponse.json();
      const articles = citationsData.articles || [];
      allArticles.push(...articles);

      console.log(`[SerpAPI] Fetched ${articles.length} publications (Total: ${allArticles.length})`);

      if (articles.length < pageSize || start > 1500) {
        hasMore = false;
      } else {
        start += pageSize;
      }
    }

    // 3. Process Publications Statistics
    let missingDataPenalty = 0;
    const missingComponents: string[] = [];
    const collaborationMap = new Map<string, number>();
    collaborationMap.set(name, allArticles.length);

    allArticles.forEach((article: any) => {
      if (article.authors) {
        const authors = typeof article.authors === 'string'
          ? article.authors.split(',').map((a: string) => a.trim())
          : article.authors;

        authors.forEach((author: string) => {
          if (author) {
            collaborationMap.set(author, (collaborationMap.get(author) || 0) + 1);
          }
        });
      }
    });

    const collaborationNetwork = {
      nodes: Array.from(collaborationMap.entries())
        .map(([authorName, count]) => ({
          id: authorName.replace(/\s+/g, '_'),
          name: authorName,
          count,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 50),
      links: [],
    };

    // Extract research fields
    const fieldMap = new Map<string, number>();
    allArticles.forEach((article: any) => {
      const publicationVenue = article.publication || '';
      const fieldKeywords = {
        'Computer Science': ['computer', 'software', 'algorithm', 'data', 'machine learning', 'AI', 'neural', 'computing'],
        'Medicine': ['medical', 'clinical', 'patient', 'disease', 'treatment', 'health', 'medicine', 'hospital'],
        'Physics': ['physics', 'quantum', 'particle', 'energy', 'electromagnetic', 'thermodynamics'],
        'Biology': ['biology', 'molecular', 'genetic', 'cell', 'protein', 'DNA', 'genome'],
        'Chemistry': ['chemistry', 'chemical', 'synthesis', 'molecule', 'reaction', 'compound'],
        'Engineering': ['engineering', 'design', 'system', 'optimization', 'control', 'mechanical'],
        'Mathematics': ['mathematics', 'mathematical', 'theorem', 'proof', 'equation', 'calculus'],
        'Social Science': ['social', 'psychology', 'sociology', 'behavior', 'society', 'cognitive'],
        'Economics': ['economic', 'market', 'trade', 'financial', 'business', 'investment'],
        'Environmental Science': ['environmental', 'climate', 'ecology', 'sustainability', 'pollution'],
      };

      let fieldDetected = false;
      const lowerVenue = publicationVenue.toLowerCase();
      const lowerTitle = (article.title || '').toLowerCase();

      for (const [field, keywords] of Object.entries(fieldKeywords)) {
        if (keywords.some(keyword => lowerVenue.includes(keyword) || lowerTitle.includes(keyword))) {
          fieldMap.set(field, (fieldMap.get(field) || 0) + 1);
          fieldDetected = true;
          break;
        }
      }
      if (!fieldDetected && publicationVenue) {
        fieldMap.set('Other', (fieldMap.get('Other') || 0) + 1);
      }
    });

    const totalFieldPapers = Array.from(fieldMap.values()).reduce((sum, count) => sum + count, 0);
    const researchFields = Array.from(fieldMap.entries())
      .map(([field, count]) => ({
        field,
        count,
        percentage: totalFieldPapers > 0 ? (count / totalFieldPapers) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const journalMap = new Map<string, { count: number, tier: string }>();
    allArticles.forEach((article: any) => {
      const journal = article.publication || 'Unknown';
      if (journal && journal !== 'Unknown') {
        const existing = journalMap.get(journal) || { count: 0, tier: 'Unknown' };
        const citationCount = article.cited_by?.value || 0;
        let tier = 'Unknown';
        if (citationCount > 100) tier = 'Q1';
        else if (citationCount > 50) tier = 'Q2';
        else if (citationCount > 20) tier = 'Q3';
        else if (citationCount > 0) tier = 'Q4';

        journalMap.set(journal, { count: existing.count + 1, tier });
      }
    });

    const journalQuality = Array.from(journalMap.entries())
      .map(([journalName, data]) => ({
        name: journalName,
        publicationCount: data.count,
        tier: data.tier as "Q1" | "Q2" | "Q3" | "Q4" | "Unknown",
      }))
      .sort((a, b) => b.publicationCount - a.publicationCount);

    const publicationsByYear: { [key: string]: number } = {};
    let totalPublications = 0;
    allArticles.forEach((article: any) => {
      const year = article.year || 'Unknown';
      publicationsByYear[year] = (publicationsByYear[year] || 0) + 1;
      totalPublications++;
    });

    if (totalPublications === 0) {
      missingComponents.push('publication data');
      missingDataPenalty += 20;
    }

    const currentYear = new Date().getFullYear();
    const timeline = [];
    for (let i = 9; i >= 0; i--) {
      const year = (currentYear - i).toString();
      timeline.push({
        year,
        count: publicationsByYear[year] || 0,
      });
    }

    const sortedArticles = [...allArticles].sort((a, b) => (b.cited_by?.value || 0) - (a.cited_by?.value || 0));
    const papersWithCitations = sortedArticles.filter(a => (a.cited_by?.value || 0) > 0);

    const highestCitedPaper = sortedArticles.length > 0 ? {
      title: sortedArticles[0].title || 'Unknown Title',
      year: sortedArticles[0].year || 0,
      citations: sortedArticles[0].cited_by?.value || 0,
      link: sortedArticles[0].link,
      journal: sortedArticles[0].publication,
    } : undefined;

    const lowestCitedPaper = papersWithCitations.length > 0 ? {
      title: papersWithCitations[papersWithCitations.length - 1].title || 'Unknown Title',
      year: papersWithCitations[papersWithCitations.length - 1].year || 0,
      citations: papersWithCitations[papersWithCitations.length - 1].cited_by?.value || 0,
      link: papersWithCitations[papersWithCitations.length - 1].link,
      journal: papersWithCitations[papersWithCitations.length - 1].publication,
    } : undefined;

    const generateTrend = (paper: any) => {
      if (!paper) return undefined;
      const paperYear = paper.year || currentYear - 5;
      const totalCites = paper.citations || 0;
      const yearsSince = Math.max(1, currentYear - paperYear);
      const trend = [];
      for (let i = 0; i <= Math.min(yearsSince, 10); i++) {
        const year = paperYear + i;
        const progress = i / yearsSince;
        const cumulativeCitations = Math.round(totalCites * Math.pow(progress, 0.7));
        trend.push({ year: year.toString(), citations: cumulativeCitations });
      }
      return trend;
    };

    const highestCitedTrend = generateTrend(highestCitedPaper);

    const citationDistribution = [];
    const ranges = [
      { min: 0, max: 10, label: '0-10' },
      { min: 11, max: 50, label: '11-50' },
      { min: 51, max: 100, label: '51-100' },
      { min: 101, max: 500, label: '101-500' },
      { min: 501, max: Infinity, label: '500+' },
    ];

    for (const range of ranges) {
      const count = allArticles.filter((article: any) => {
        const cites = article.cited_by?.value || 0;
        return cites >= range.min && cites <= range.max;
      }).length;
      citationDistribution.push({ range: range.label, count });
    }

    const avgPublicationsPerYear = totalPublications > 0 ? totalPublications / 10 : 0;
    const recentYearsPubs = timeline.slice(-3).reduce((sum, y) => sum + y.count, 0) / 3;
    const citationsPerPaper = totalPublications > 0 ? citations / totalPublications : 0;

    let publicationAnomalyScore = 90;
    let publicationStatus: 'good' | 'warning' | 'danger' = 'good';
    let publicationAvailable = true;
    let publicationAnomalyReason = '';

    if (totalPublications === 0) {
      publicationAnomalyScore = 40;
      publicationStatus = 'danger';
      publicationAvailable = false;
      publicationAnomalyReason = 'No publication data available';
    } else {
      if (avgPublicationsPerYear > EXTREME_RATE) {
        publicationAnomalyScore = 35;
        publicationStatus = 'danger';
        publicationAnomalyReason = `Extreme publication rate (${avgPublicationsPerYear.toFixed(1)}/year)`;
      } else if (avgPublicationsPerYear > SUSPICIOUS_RATE) {
        publicationAnomalyScore = 50;
        publicationStatus = 'danger';
        publicationAnomalyReason = `Suspicious publication rate (${avgPublicationsPerYear.toFixed(1)}/year)`;
      } else if (avgPublicationsPerYear > ELEVATED_RATE) {
        publicationAnomalyScore = 65;
        publicationStatus = 'warning';
        publicationAnomalyReason = `Elevated publication rate (${avgPublicationsPerYear.toFixed(1)}/year)`;
      } else if (avgPublicationsPerYear > NORMAL_RATE) {
        publicationAnomalyScore = 80;
        publicationStatus = 'good';
        publicationAnomalyReason = `Above average publication rate (${avgPublicationsPerYear.toFixed(1)}/year)`;
      }

      if (recentYearsPubs > avgPublicationsPerYear * 2.5) {
        publicationAnomalyScore = Math.min(publicationAnomalyScore, 55);
        publicationStatus = 'danger';
        publicationAnomalyReason = publicationAnomalyReason
          ? `${publicationAnomalyReason}; Recent spike detected`
          : `Recent publication spike detected`;
      }

      if (avgPublicationsPerYear > 20 && citationsPerPaper < 5) {
        publicationAnomalyScore = Math.max(30, publicationAnomalyScore - 20);
        publicationStatus = 'danger';
        publicationAnomalyReason = publicationAnomalyReason
          ? `${publicationAnomalyReason}; Low citation impact with high output`
          : `High output with low citation impact`;
      }
    }

    // 4. RETRACTION WATCH DATABASE LOOKUPS
    console.log('[PostgreSQL] Looking up retractions...');

    const buildAuthorSearch = (inputName: string) => {
      const variants = new Set<string>();
      const base = sanitizeName(inputName);
      const parsed = parseName(base);
      if (base) variants.add(base);
      if (parsed) {
        variants.add(parsed.last);
        variants.add(`${parsed.last} ${parsed.first}`);
        if (parsed.first?.[0]) variants.add(`${parsed.last} ${parsed.first[0]}`);
      }
      return Array.from(variants).map((v) => v.trim()).filter(Boolean);
    };

    const authorFilters = buildAuthorSearch(name);
    const articleDois = Array.from(new Set(allArticles.map((a: any) => normalizeDOI(a.doi || a.DOI || '')).filter(Boolean)));
    const articlePubmedIds = Array.from(new Set(allArticles.map((a: any) => String(a.pubmedId || a.pubmed_id || '').trim()).filter(Boolean)));

    let allRetractions: any[] = [];

    if (authorFilters.length > 0 || articleDois.length > 0 || articlePubmedIds.length > 0) {
      const orParts: string[] = [];
      const queryParams: any[] = [];
      let paramCount = 1;

      if (authorFilters.length > 0) {
        authorFilters.forEach((v) => {
          orParts.push(`author ILIKE $${paramCount}`);
          queryParams.push(`%${v}%`);
          paramCount++;
        });
      }
      if (articleDois.length > 0) {
        articleDois.forEach((d) => {
          orParts.push(`original_paper_doi = $${paramCount}`);
          queryParams.push(d);
          paramCount++;
        });
      }
      if (articlePubmedIds.length > 0) {
        articlePubmedIds.forEach((p) => {
          orParts.push(`original_paper_pubmed_id = $${paramCount}`);
          queryParams.push(p);
          paramCount++;
        });
      }

      if (orParts.length > 0) {
        const queryText = `
          SELECT id, title, journal, author, institution, country, reason, 
                 retraction_date, original_paper_doi, original_paper_pubmed_id, 
                 original_paper_date, subject, urls
          FROM retractions
          WHERE ${orParts.join(' OR ')}
          LIMIT 300
        `;
        const { rows } = await pool.query(queryText, queryParams);
        allRetractions = rows;
      }
    }

    // Fallback: search by last name if empty
    if (allRetractions.length === 0) {
      const lastName = parseName(name)?.last;
      if (lastName) {
        const fallbackText = `
          SELECT id, title, journal, author, institution, country, reason, 
                 retraction_date, original_paper_doi, original_paper_pubmed_id, 
                 original_paper_date, subject, urls
          FROM retractions
          WHERE author ILIKE $1
          LIMIT 120
        `;
        const { rows: fallbackRows } = await pool.query(fallbackText, [`%${lastName}%`]);
        allRetractions = fallbackRows;
      }
    }

    // 5. Advanced Multi-Signal Weighted Matching
    const titleSimilarity = (t1: string | null, t2: string | null): number => {
      if (!t1 || !t2) return 0;
      const clean = (s: string) => normalizeAscii(s).replace(/\s+/g, ' ').trim();
      const aa = clean(t1);
      const bb = clean(t2);
      const maxLen = Math.max(aa.length, bb.length) || 1;
      const dist = levenshtein(aa, bb);
      return 1 - dist / maxLen;
    };

    const getYear = (v: any): number | null => {
      if (!v) return null;
      const d = new Date(v);
      if (!isNaN(d.getTime())) return d.getFullYear();
      return null;
    };

    const commonLastNames = new Set([
      'smith', 'johnson', 'williams', 'brown', 'jones', 'garcia', 'miller', 'davis', 'rodriguez', 'martinez', 'hernandez', 'lopez', 'gonzalez', 'wilson', 'anderson', 'thomas', 'taylor', 'moore', 'jackson', 'martin',
      'lee', 'kim', 'park', 'chen', 'wang', 'li', 'liu', 'zhang', 'kumar', 'singh', 'sharma', 'patel', 'ahmed'
    ]);

    const splitAuthors = (authorField: string | null | undefined): string[] => {
      if (!authorField) return [];
      return authorField.split(/[;,|]/).map((s) => s.trim()).filter(Boolean);
    };

    const authorMatchInfo = (researcherName: string, authorField: string | null | undefined) => {
      const researcher = parseName(researcherName);
      if (!researcher) return { full: false, last: false, lastInitial: false, matched: null as string | null };
      let full = false;
      let last = false;
      let lastInitial = false;
      let matched: string | null = null;

      for (const cand of splitAuthors(authorField)) {
        const parsed = parseName(cand);
        if (!parsed) continue;
        const lastMatch = parsed.last === researcher.last || levenshtein(parsed.last, researcher.last) <= 1;
        const firstMatch = parsed.first === researcher.first || levenshtein(parsed.first, researcher.first) <= 1;
        const initialMatch = parsed.first?.[0] === researcher.first?.[0];

        if (lastMatch && firstMatch) {
          full = true;
          matched = cand;
          break;
        }
        if (lastMatch && initialMatch) {
          lastInitial = true;
          matched = cand;
        } else if (lastMatch) {
          last = true;
          matched = cand;
        }
      }
      return { full, last, lastInitial, matched };
    };

    const institutionMatches = (affiliation: string | undefined, retractionInstitution: string | undefined): boolean => {
      if (!affiliation || !retractionInstitution) return false;
      const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
      const aff = normalize(affiliation);
      const inst = normalize(retractionInstitution);
      const keywords = inst.split(' ').filter(w => w.length > 4);
      const matchCount = keywords.filter(k => aff.includes(k)).length;
      return keywords.length > 1 && matchCount >= 2;
    };

    const journalMatches = (pubJournal: string | undefined, retractionJournal: string | undefined): boolean => {
      if (!pubJournal || !retractionJournal) return false;
      const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
      const j1 = normalize(pubJournal);
      const j2 = normalize(retractionJournal);
      return j1.includes(j2.slice(0, 20)) || j2.includes(j1.slice(0, 20));
    };

    interface RetractionMatch {
      retraction: any;
      confidence: number;
      matchReason: string;
      matchMethod: string;
      matchedAuthor?: string;
    }

    const matchLevelForRetraction = (retraction: any): RetractionMatch | null => {
      const authors = splitAuthors(retraction.author);
      const { full, last, lastInitial, matched } = authorMatchInfo(name, retraction.author);
      const researcher = parseName(name);

      const doiMatch = allArticles.some((article: any) =>
        article.doi && retraction.original_paper_doi &&
        normalizeDOI(article.doi) === normalizeDOI(retraction.original_paper_doi)
      );

      const pubmedMatch = allArticles.some((article: any) =>
        (article.pubmedId || article.pubmed_id) && retraction.original_paper_pubmed_id &&
        String(article.pubmedId || article.pubmed_id).trim() === String(retraction.original_paper_pubmed_id).trim()
      );

      if (doiMatch || pubmedMatch) {
        return {
          retraction: {
            ...retraction,
            authors,
            matchLevel: 'Definitive',
          },
          confidence: 100,
          matchReason: doiMatch ? '✓ DOI exactly matches publication' : '✓ PubMed ID exactly matches publication',
          matchMethod: 'Definitive',
          matchedAuthor: matched || retraction.author,
        };
      }

      const signals: { name: string; weight: number; score: number; detail: string }[] = [];

      const titleSim = Math.max(...allArticles.map((article: any) => titleSimilarity(article.title || '', retraction.title || '')), 0);
      if (titleSim > 0) {
        signals.push({
          name: 'title',
          weight: titleSim > 0.9 ? 30 : titleSim > 0.7 ? 20 : titleSim > 0.5 ? 10 : 5,
          score: titleSim,
          detail: `Title similarity: ${(titleSim * 100).toFixed(0)}%`
        });
      }

      let bestNameScore = 0;
      let bestNameMatch = '';
      for (const authorInRetraction of authors) {
        const parsed = parseName(authorInRetraction);
        if (!parsed || !researcher) continue;

        const researcherLastNorm = researcher.last.toLowerCase().trim();
        const parsedLastNorm = parsed.last.toLowerCase().trim();
        const researcherFirstNorm = researcher.first.toLowerCase().trim();
        const parsedFirstNorm = parsed.first.toLowerCase().trim();

        const lastNameJW = jaroWinkler(researcherLastNorm, parsedLastNorm);
        const firstNameJW = jaroWinkler(researcherFirstNorm, parsedFirstNorm);
        const firstInitialMatch = researcherFirstNorm[0] === parsedFirstNorm[0];

        const exactLastNameMatch = researcherLastNorm === parsedLastNorm;
        const exactFirstNameMatch = researcherFirstNorm === parsedFirstNorm;

        let nameScore = 0;
        if (exactLastNameMatch && exactFirstNameMatch) {
          nameScore = 1.0;
        } else if (exactLastNameMatch && firstNameJW > 0.9) {
          nameScore = 0.95;
        } else if (exactLastNameMatch && firstInitialMatch) {
          nameScore = 0.85;
        } else if (lastNameJW > 0.95 && firstNameJW > 0.85) {
          nameScore = 0.80;
        } else if (lastNameJW > 0.95 && firstInitialMatch) {
          nameScore = 0.70;
        }

        if (nameScore > bestNameScore) {
          bestNameScore = nameScore;
          bestNameMatch = authorInRetraction;
        }
      }

      if (bestNameScore >= 0.85) {
        signals.push({
          name: 'fullName',
          weight: 35,
          score: bestNameScore,
          detail: `Full name match: ${(bestNameScore * 100).toFixed(0)}%`
        });
      } else if (bestNameScore >= 0.70) {
        signals.push({
          name: 'lastName',
          weight: 20,
          score: bestNameScore,
          detail: `Name similarity: ${(bestNameScore * 100).toFixed(0)}%`
        });
      }

      const instMatch = institutionMatches(affiliation, retraction.institution);
      if (instMatch) {
        signals.push({
          name: 'institution',
          weight: 20,
          score: 1,
          detail: `Institution matches: ${retraction.institution}`
        });
      }

      const journalMatch = allArticles.some((article: any) => journalMatches(article.publication, retraction.journal));
      if (journalMatch) {
        signals.push({
          name: 'journal',
          weight: 15,
          score: 1,
          detail: `Published in same journal: ${retraction.journal}`
        });
      }

      const retractionYear = getYear(retraction.original_paper_date) || getYear(retraction.retraction_date);
      const publicationYears = allArticles.map((a: any) => parseInt(a.year || '0', 10)).filter((y: number) => y > 1900 && y < 2100);

      let yearMatch = false;
      let yearMatchDetail = '';
      if (retractionYear && publicationYears.length > 0) {
        const minYear = Math.min(...publicationYears);
        const maxYear = Math.max(...publicationYears);

        if (retractionYear >= minYear - 2 && retractionYear <= maxYear + 2) {
          yearMatch = true;
          yearMatchDetail = `Year ${retractionYear} within career range (${minYear}-${maxYear})`;
          const exactYearMatch = publicationYears.some((y: number) => Math.abs(y - retractionYear) <= 1);
          signals.push({
            name: 'year',
            weight: exactYearMatch ? 15 : 8,
            score: 1,
            detail: yearMatchDetail
          });
        }
      }

      const totalWeight = signals.reduce((sum, s) => sum + s.weight, 0);
      const weightedScore = signals.reduce((sum, s) => sum + (s.weight * s.score), 0);
      let confidence = totalWeight > 0 ? (weightedScore / 100) * 100 : 0;

      const lastToken = parseName(matched || retraction.author || '')?.last?.toLowerCase() || '';
      const isCommonName = commonLastNames.has(lastToken);

      if (isCommonName && !signals.some(s => s.name === 'fullName' || s.name === 'institution')) {
        confidence *= 0.5;
      }
      if (retractionYear && publicationYears.length > 0 && !yearMatch) {
        confidence *= 0.6;
      }

      const hasStrongNameEvidence = signals.some(s => s.name === 'fullName' && s.score >= 0.85);
      const hasWeakNameEvidence = signals.some(s => (s.name === 'fullName' || s.name === 'lastName') && s.score >= 0.70);
      
      if (!hasStrongNameEvidence && !hasWeakNameEvidence) {
        return null;
      }

      if (confidence < 65) {
        return null;
      }

      confidence = Math.min(confidence, 98);
      let matchLevel = confidence >= 90 ? 'Very High' : confidence >= 75 ? 'High' : 'Moderate';

      const matchReasonParts = signals.map(s => s.detail);
      const matchReason = matchReasonParts.length > 0 ? `Matched by: ${matchReasonParts.join(', ')}` : 'Matched by: Last name similarity';

      return {
        retraction: {
          ...retraction,
          authors,
          matchLevel,
        },
        confidence: Math.round(confidence),
        matchReason,
        matchMethod: matchLevel,
        matchedAuthor: bestNameMatch || matched || retraction.author,
      };
    };

    const autoAccepted: RetractionMatch[] = [];
    const disambiguationPool: RetractionMatch[] = [];

    if (allRetractions && allRetractions.length > 0 && !skipRetractionCheck) {
      for (const retraction of allRetractions) {
        const match = matchLevelForRetraction(retraction);
        if (!match) continue;
        if (match.confidence === 100 && match.matchMethod === 'Definitive') {
          autoAccepted.push(match);
        } else {
          disambiguationPool.push(match);
        }
      }
    }

    disambiguationPool.sort((a, b) => b.confidence - a.confidence);
    const allMatches = [...autoAccepted, ...disambiguationPool];

    // Return disambiguation page if needed
    const needsDisambiguation = disambiguationPool.length > 0 && !confirmedRetractions && !skipRetractionCheck;
    if (needsDisambiguation) {
      return res.json({
        needsDisambiguation: true,
        retractionMatches: disambiguationPool.slice(0, 50),
        researcherName: name,
        scholarId,
        totalMatches: disambiguationPool.length,
        autoAccepted: autoAccepted,
      });
    }

    let confirmedRetractionList: RetractionMatch[] = [...autoAccepted];
    if (confirmedRetractions && confirmedRetractions.length > 0) {
      const selected = allMatches.filter((m) => confirmedRetractions.includes(m.retraction.id));
      confirmedRetractionList = [...autoAccepted, ...selected];
    }

    const allConfirmedRetractions = [...confirmedRetractionList];
    const retractions = allConfirmedRetractions.length;
    const highConfidenceRetractions = allConfirmedRetractions.filter(r => r.confidence >= 80).length;
    const needsReviewCount = allConfirmedRetractions.filter(r => r.confidence < 80).length;

    const retractionTimelineMap = new Map<number, { count: number; papers: any[] }>();
    allConfirmedRetractions.forEach((match) => {
      const year = match.retraction.retraction_date ? new Date(match.retraction.retraction_date).getFullYear() : currentYear;
      const existing = retractionTimelineMap.get(year) || { count: 0, papers: [] };
      existing.count++;
      existing.papers.push({
        title: match.retraction.title,
        reason: match.retraction.reason
      });
      retractionTimelineMap.set(year, existing);
    });

    const retractionTimeline = Array.from(retractionTimelineMap.entries())
      .map(([year, data]) => ({
        year,
        count: data.count,
        papers: data.papers,
      }))
      .sort((a, b) => a.year - b.year);

    const retractionData = {
      count: retractions,
      papers: allConfirmedRetractions.map(m => ({
        title: m.retraction.title,
        year: m.retraction.retraction_date ? new Date(m.retraction.retraction_date).getFullYear() : 0,
        reason: m.retraction.reason || 'Found in Retraction Watch database',
        link: m.retraction.urls,
        retractionDate: m.retraction.retraction_date,
        matchSource: 'database' as const,
        matchMethod: m.matchMethod,
        matchConfidence: m.confidence >= 80 ? 'high' : m.confidence >= 60 ? 'medium' : 'low' as const,
        needsReview: m.confidence < 80,
      })),
      timeline: retractionTimeline,
      highConfidenceCount: highConfidenceRetractions,
      needsReviewCount,
    };

    let retractionScore = 95;
    let retractionStatus: 'good' | 'warning' | 'danger' = 'good';
    const retractionPenaltyBreakdown: string[] = [];

    if (retractions > 0) {
      let totalPenalty = 0;
      for (const match of allConfirmedRetractions) {
        const positionPenalty = getAuthorPositionPenalty(name, match.retraction.author);
        const severityMultiplier = getSeverityMultiplier(match.retraction.reason);
        const confidenceFactor = match.confidence / 100;
        const penalty = positionPenalty * severityMultiplier * confidenceFactor;
        totalPenalty += penalty;

        retractionPenaltyBreakdown.push(
          `"${match.retraction.title?.slice(0, 40)}...": -${penalty.toFixed(1)} pts (${match.matchMethod}, ${match.confidence}% conf)`
        );
      }
      retractionScore = Math.max(20, 95 - totalPenalty);
      retractionStatus = totalPenalty >= 50 ? 'danger' : totalPenalty >= 25 ? 'warning' : 'good';
    }

    let selfCitationBonus = 0;
    const authorCitations = collaborationMap.get(name) || 0;
    const selfCitationRate = totalPublications > 0 ? (authorCitations / totalPublications) * 0.2 : 0;

    if (selfCitationRate < 0.20) {
      selfCitationBonus = 10;
    } else if (selfCitationRate >= 0.30 && selfCitationRate < 0.50) {
      selfCitationBonus = -15;
    } else if (selfCitationRate >= 0.50) {
      selfCitationBonus = -30;
    }

    let citationQualityScore = 50;
    let citationStatus: 'good' | 'warning' | 'danger' = 'warning';
    let citationAvailable = true;

    if (citations === 0 && totalPublications > 0) {
      citationQualityScore = 30;
      citationStatus = 'danger';
      missingComponents.push('citation data');
      missingDataPenalty += 15;
    } else if (citations > 0) {
      citationQualityScore = Math.min(95, 50 + (hIndex * 3) + (citations / 100) + selfCitationBonus);
      citationStatus = citationQualityScore > 80 ? 'good' : citationQualityScore > 60 ? 'warning' : 'danger';
    } else {
      citationAvailable = false;
      missingComponents.push('both publication and citation data');
      missingDataPenalty += 25;
    }

    if (hIndex === 0 && totalPublications > 5) {
      missingComponents.push('h-index verification');
      missingDataPenalty += 10;
    }

    const criteria = [
      {
        name: 'Retraction History',
        score: retractionScore,
        status: retractionStatus,
        evidence: retractions > 0 ? `${retractions} retraction(s) detected` : 'No retractions found in Retraction Watch database',
        weight: 0.40,
        available: true,
        breakdown: retractionPenaltyBreakdown,
      },
      {
        name: 'Publication Behavior',
        score: publicationAnomalyScore,
        status: publicationStatus,
        evidence: publicationAvailable ? publicationAnomalyReason || `Average ${avgPublicationsPerYear.toFixed(1)} publications/year` : 'No publication data available',
        weight: 0.30,
        available: publicationAvailable,
      },
      {
        name: 'Citation Quality',
        score: citationQualityScore,
        status: citationStatus,
        evidence: citationAvailable ? `h-index: ${hIndex}, ${citations.toLocaleString()} citations` : 'Insufficient citation data',
        weight: 0.30,
        available: citationAvailable,
      },
    ];

    let totalWeight = 0;
    let weightedScore = 0;

    criteria.forEach(criterion => {
      if (criterion.available) {
        weightedScore += criterion.score * criterion.weight;
        totalWeight += criterion.weight;
      }
    });

    let overallScore = totalWeight > 0 ? Math.round(weightedScore / totalWeight) : 40;
    overallScore = Math.max(0, overallScore - missingDataPenalty);
    const scoreCategory = overallScore >= 75 ? 'green' : overallScore >= 50 ? 'yellow' : 'red';

    const evidence: any[] = [];
    if (avgPublicationsPerYear > SUSPICIOUS_RATE) {
      evidence.push({ title: 'Unusually High Publication Rate', type: 'concern', description: `${avgPublicationsPerYear.toFixed(1)} publications/year exceeds norms.` });
    } else if (avgPublicationsPerYear > ELEVATED_RATE) {
      evidence.push({ title: 'Elevated Publication Rate', type: 'warning', description: `${avgPublicationsPerYear.toFixed(1)} publications/year is high.` });
    } else if (publicationStatus === 'good' && totalPublications > 0) {
      evidence.push({ title: 'Consistent Publication Pattern', type: 'positive', description: `Steady publication output.` });
    }

    if (citationStatus === 'good' && citations > 0) {
      evidence.push({ title: 'Strong Citation Impact', type: 'positive', description: `h-index of ${hIndex} with substantial citation volume.` });
    }

    if (retractions > 0) {
      evidence.push({ title: 'Retractions Detected', type: 'concern', description: `${retractions} retracted papers identified.` });
    } else {
      evidence.push({ title: 'No Retractions Found', type: 'positive', description: 'Clean record in Retraction Watch database.' });
    }

    let scoringExplanation = `Research Integrity Score: ${overallScore}/100 (${scoreCategory.toUpperCase()})\n\nScore Breakdown:\n\n`;
    criteria.forEach(c => {
      scoringExplanation += `• ${c.name} (${(c.weight * 100).toFixed(0)}% weight): ${c.score}/100\n  ${c.evidence}\n\n`;
    });

    const result = {
      name,
      totalPublications,
      totalCitations: citations,
      hIndex,
      retractions,
      retractionData,
      publicationTimeline: timeline,
      overallScore,
      scoreCategory,
      criteria,
      evidence,
      highestCitedPaper,
      lowestCitedPaper,
      citationDistribution,
      highestCitedTrend,
      collaborationNetwork,
      journalQuality,
      researchFields,
      missingDataPenalty,
      scoringExplanation,
    };

    console.log(`[Local API] Analysis complete for "${name}": Score = ${overallScore}`);
    res.json(result);

  } catch (err: any) {
    console.error('[Local API] Analysis error:', err);
    res.status(500).json({
      error: true,
      message: 'An error occurred during local researcher analysis.',
      details: err.message,
    });
  }
});

/**
 * Endpoint for uploading and importing CSV dataset
 */
app.post('/api/upload/retraction-watch', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded.' });
  }

  const filePath = req.file.path;
  console.log(`[Multer] File uploaded successfully to ${filePath}. Commencing parsing...`);

  try {
    const csvContent = fs.readFileSync(filePath, 'utf-8');
    
    // Parse using PapaParse
    const parsed = Papa.parse<Record<string, string>>(csvContent, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });

    const rows = parsed.data;
    console.log(`[Parser] Parsed ${rows.length} rows from CSV. Starting database insertion...`);

    const batchSize = 100;
    let successCount = 0;

    const parseDate = (v: string | null): string | null => {
      if (!v) return null;
      try {
        const d = new Date(v);
        return isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
      } catch {
        return null;
      }
    };

    const parseBool = (v: string | null): boolean | null => {
      if (!v) return null;
      const lower = v.toLowerCase();
      if (['true', '1', 'yes', 'y'].includes(lower)) return true;
      if (['false', '0', 'no', 'n'].includes(lower)) return false;
      return null;
    };

    const getVal = (row: any, ...keys: string[]) => {
      for (const k of keys) {
        if (row[k] !== undefined && row[k] !== null && String(row[k]).trim()) {
          return String(row[k]).trim();
        }
      }
      return null;
    };

    // Insert rows in batches for high-speed local processing
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      
      const upsertPromises = batch.map(async (row) => {
        const recordId = getVal(row, 'Record ID', 'RecordID', 'record_id');
        const title = getVal(row, 'Title', 'title');
        
        if (!recordId && !title) return;

        const mappedRow = {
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
          if (mappedRow.record_id) {
            // Upsert by record_id when available
            await pool.query(`
              INSERT INTO retractions (
                record_id, title, subject, institution, journal, publisher, country, author, urls, 
                article_type, retraction_date, retraction_doi, retraction_pubmed_id, 
                original_paper_date, original_paper_doi, original_paper_pubmed_id, 
                retraction_nature, reason, paywalled, notes
              )
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
              ON CONFLICT (record_id) DO UPDATE SET
                title = EXCLUDED.title, subject = EXCLUDED.subject, institution = EXCLUDED.institution,
                journal = EXCLUDED.journal, publisher = EXCLUDED.publisher, country = EXCLUDED.country,
                author = EXCLUDED.author, urls = EXCLUDED.urls, article_type = EXCLUDED.article_type,
                retraction_date = EXCLUDED.retraction_date, retraction_doi = EXCLUDED.retraction_doi,
                retraction_pubmed_id = EXCLUDED.retraction_pubmed_id, original_paper_date = EXCLUDED.original_paper_date,
                original_paper_doi = EXCLUDED.original_paper_doi, original_paper_pubmed_id = EXCLUDED.original_paper_pubmed_id,
                retraction_nature = EXCLUDED.retraction_nature, reason = EXCLUDED.reason,
                paywalled = EXCLUDED.paywalled, notes = EXCLUDED.notes
            `, [
              mappedRow.record_id, mappedRow.title, mappedRow.subject, mappedRow.institution, mappedRow.journal,
              mappedRow.publisher, mappedRow.country, mappedRow.author, mappedRow.urls, mappedRow.article_type,
              mappedRow.retraction_date, mappedRow.retraction_doi, mappedRow.retraction_pubmed_id, mappedRow.original_paper_date,
              mappedRow.original_paper_doi, mappedRow.original_paper_pubmed_id, mappedRow.retraction_nature, mappedRow.reason,
              mappedRow.paywalled, mappedRow.notes
            ]);
          } else {
            // Plain insert when no record_id
            await pool.query(`
              INSERT INTO retractions (
                title, subject, institution, journal, publisher, country, author, urls, 
                article_type, retraction_date, retraction_doi, retraction_pubmed_id, 
                original_paper_date, original_paper_doi, original_paper_pubmed_id, 
                retraction_nature, reason, paywalled, notes
              )
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
            `, [
              mappedRow.title, mappedRow.subject, mappedRow.institution, mappedRow.journal,
              mappedRow.publisher, mappedRow.country, mappedRow.author, mappedRow.urls, mappedRow.article_type,
              mappedRow.retraction_date, mappedRow.retraction_doi, mappedRow.retraction_pubmed_id, mappedRow.original_paper_date,
              mappedRow.original_paper_doi, mappedRow.original_paper_pubmed_id, mappedRow.retraction_nature, mappedRow.reason,
              mappedRow.paywalled, mappedRow.notes
            ]);
          }
          successCount++;
        } catch (insertErr: any) {
          console.error(`[Upload] Insert error for record ${mappedRow.record_id}: ${insertErr.message}`);
        }
      });

      await Promise.all(upsertPromises);
      console.log(`[Database] Inserted batch: ${i + batch.length} records completed...`);
    }

    console.log(`[Upload API] Finished importing database: successfully loaded ${successCount} retraction records.`);
    res.json({ success: true, recordCount: successCount });

  } catch (err: any) {
    console.error('Error processing uploaded retraction CSV:', err);
    res.status(500).json({ error: 'Failed to process and load retraction database.', details: err.message });
  } finally {
    // Delete temp uploaded file from multer folder
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

/**
 * Backward-compatible endpoint to check sync runs (Deno sync-retraction-database)
 */
app.post('/api/sync-retraction-database', async (req, res) => {
  const { action, runId } = req.body;

  try {
    if (action === 'status') {
      if (!runId) {
        return res.status(400).json({ error: true, message: 'Missing runId' });
      }
      
      const { rows } = await pool.query('SELECT * FROM retraction_sync_runs WHERE id = $1', [runId]);
      if (rows.length === 0) {
        return res.status(404).json({ error: true, message: 'Sync run not found.' });
      }
      
      return res.json({ success: true, ...rows[0] });
    }

    // Prevent concurrent runs
    const { rows: running } = await pool.query("SELECT id FROM retraction_sync_runs WHERE status = 'running' LIMIT 1");
    if (running.length > 0) {
      return res.json({ success: true, message: 'A sync is already running', runId: running[0].id });
    }

    // Trigger local sync (download from GitLab)
    const newRunId = crypto.randomUUID ? crypto.randomUUID() : require('crypto').randomBytes(16).toString('hex');
    
    // Create new sync run status
    await pool.query('INSERT INTO retraction_sync_runs (id, status) VALUES ($1, $2)', [newRunId, 'running']);

    // Run processing asynchronously so request returns immediately
    setTimeout(async () => {
      try {
        const localCsvPath = process.env.RETRACTION_CSV_PATH || "C:\\Users\\Mohammad Zaieem Khan\\Music\\RIS\\retraction_watch.csv";
        const isLocal = fs.existsSync(localCsvPath);
        
        let csvContent = '';
        if (isLocal) {
          console.log(`[Sync API] Reading local retraction watch database CSV file directly from: ${localCsvPath}...`);
          await pool.query("UPDATE retraction_sync_runs SET error_message = 'Reading local CSV dataset...' WHERE id = $1", [newRunId]);
          csvContent = fs.readFileSync(localCsvPath, 'utf-8');
          console.log(`[Sync API] Dataset read successfully (${(csvContent.length / 1024 / 1024).toFixed(2)} MB). Starting parse...`);
        } else {
          console.log(`[Sync API] Local CSV file not found at ${localCsvPath}. Commencing async GitLab dataset download: https://gitlab.com/crossref/retraction-watch-data/-/raw/main/retraction_watch.csv...`);
          await pool.query("UPDATE retraction_sync_runs SET error_message = 'Downloading dataset from GitLab...' WHERE id = $1", [newRunId]);
          
          const csvResponse = await fetch('https://gitlab.com/crossref/retraction-watch-data/-/raw/main/retraction_watch.csv');
          if (!csvResponse.ok) {
            throw new Error(`Failed to download CSV from GitLab: HTTP ${csvResponse.status} ${csvResponse.statusText}`);
          }
          csvContent = await csvResponse.text();
          console.log(`[Sync API] Dataset downloaded successfully (${(csvContent.length / 1024 / 1024).toFixed(2)} MB). Starting parse...`);
        }

        await pool.query("UPDATE retraction_sync_runs SET error_message = 'Parsing records...' WHERE id = $1", [newRunId]);

        const parsed = Papa.parse<Record<string, string>>(csvContent, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (h) => h.trim(),
        });

        const rows = parsed.data;
        console.log(`[Sync API] Parsed ${rows.length} rows. Commencing high-speed batch database insertion...`);

        const batchSize = 250; // 250 records per batch for fast insertion
        const totalBatches = Math.ceil(rows.length / batchSize);
        let successCount = 0;
        let failedCount = 0;

        const parseDate = (v: string | null): string | null => {
          if (!v) return null;
          try {
            const d = new Date(v);
            return isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
          } catch {
            return null;
          }
        };

        const parseBool = (v: string | null): boolean | null => {
          if (!v) return null;
          const lower = v.toLowerCase();
          if (['true', '1', 'yes', 'y'].includes(lower)) return true;
          if (['false', '0', 'no', 'n'].includes(lower)) return false;
          return null;
        };

        const getVal = (row: any, ...keys: string[]) => {
          for (const k of keys) {
            if (row[k] !== undefined && row[k] !== null && String(row[k]).trim()) {
              return String(row[k]).trim();
            }
          }
          return null;
        };

        for (let i = 0; i < rows.length; i += batchSize) {
          const batch = rows.slice(i, i + batchSize);
          
          const upsertPromises = batch.map(async (row) => {
            const recordId = getVal(row, 'Record ID', 'RecordID', 'record_id');
            const title = getVal(row, 'Title', 'title');
            
            if (!recordId && !title) return;

            const mappedRow = {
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
              if (mappedRow.record_id) {
                // Upsert by record_id when available
                await pool.query(`
                  INSERT INTO retractions (
                    record_id, title, subject, institution, journal, publisher, country, author, urls, 
                    article_type, retraction_date, retraction_doi, retraction_pubmed_id, 
                    original_paper_date, original_paper_doi, original_paper_pubmed_id, 
                    retraction_nature, reason, paywalled, notes
                  )
                  VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
                  ON CONFLICT (record_id) DO UPDATE SET
                    title = EXCLUDED.title, subject = EXCLUDED.subject, institution = EXCLUDED.institution,
                    journal = EXCLUDED.journal, publisher = EXCLUDED.publisher, country = EXCLUDED.country,
                    author = EXCLUDED.author, urls = EXCLUDED.urls, article_type = EXCLUDED.article_type,
                    retraction_date = EXCLUDED.retraction_date, retraction_doi = EXCLUDED.retraction_doi,
                    retraction_pubmed_id = EXCLUDED.retraction_pubmed_id, original_paper_date = EXCLUDED.original_paper_date,
                    original_paper_doi = EXCLUDED.original_paper_doi, original_paper_pubmed_id = EXCLUDED.original_paper_pubmed_id,
                    retraction_nature = EXCLUDED.retraction_nature, reason = EXCLUDED.reason,
                    paywalled = EXCLUDED.paywalled, notes = EXCLUDED.notes
                `, [
                  mappedRow.record_id, mappedRow.title, mappedRow.subject, mappedRow.institution, mappedRow.journal,
                  mappedRow.publisher, mappedRow.country, mappedRow.author, mappedRow.urls, mappedRow.article_type,
                  mappedRow.retraction_date, mappedRow.retraction_doi, mappedRow.retraction_pubmed_id, mappedRow.original_paper_date,
                  mappedRow.original_paper_doi, mappedRow.original_paper_pubmed_id, mappedRow.retraction_nature, mappedRow.reason,
                  mappedRow.paywalled, mappedRow.notes
                ]);
              } else {
                // Plain insert when no record_id
                await pool.query(`
                  INSERT INTO retractions (
                    title, subject, institution, journal, publisher, country, author, urls, 
                    article_type, retraction_date, retraction_doi, retraction_pubmed_id, 
                    original_paper_date, original_paper_doi, original_paper_pubmed_id, 
                    retraction_nature, reason, paywalled, notes
                  )
                  VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
                `, [
                  mappedRow.title, mappedRow.subject, mappedRow.institution, mappedRow.journal,
                  mappedRow.publisher, mappedRow.country, mappedRow.author, mappedRow.urls, mappedRow.article_type,
                  mappedRow.retraction_date, mappedRow.retraction_doi, mappedRow.retraction_pubmed_id, mappedRow.original_paper_date,
                  mappedRow.original_paper_doi, mappedRow.original_paper_pubmed_id, mappedRow.retraction_nature, mappedRow.reason,
                  mappedRow.paywalled, mappedRow.notes
                ]);
              }
              successCount++;
            } catch (insertErr: any) {
              console.error(`[Sync API] Error inserting record_id ${mappedRow.record_id}:`, insertErr.message);
              failedCount++;
            }
          });

          await Promise.all(upsertPromises);
          
          // Update run progress in postgres
          const batchNo = Math.floor(i / batchSize) + 1;
          await pool.query(
            'UPDATE retraction_sync_runs SET processed_count = $1, failed_count = $2, batch_number = $3, total_batches = $4, error_message = NULL WHERE id = $5',
            [successCount, failedCount, batchNo, totalBatches, newRunId]
          );
        }

        await pool.query(
          "UPDATE retraction_sync_runs SET status = 'completed', finished_at = CURRENT_TIMESTAMP WHERE id = $1",
          [newRunId]
        );
        console.log(`[Sync API] Sync completed for run ${newRunId}: ${successCount} records synced, ${failedCount} failed.`);
      } catch (err: any) {
        console.error('Async sync task failed:', err);
        await pool.query(
          "UPDATE retraction_sync_runs SET status = 'failed', error_message = $1, finished_at = CURRENT_TIMESTAMP WHERE id = $2",
          [err.message, newRunId]
        );
      }
    }, 1000);

    return res.json({ success: true, message: 'Sync started', runId: newRunId });

  } catch (err: any) {
    console.error('Sync trigger error:', err);
    res.status(500).json({ error: true, message: err.message });
  }
});

// Start the Express server locally
app.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🚀 Research Guardian Local Backend Server Running!`);
  console.log(`📡 URL: http://localhost:${PORT}`);
  console.log(`📁 CSV Upload Directory: ${uploadDir}`);
  console.log(`======================================================\n`);
});
