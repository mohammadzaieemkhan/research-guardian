import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AnalyzeRequest {
  type: string;
  value: string;
  selectedScholarId?: string;
  selectedRetractionAuthor?: string;
  skipRetractionCheck?: boolean;
  confirmedRetractions?: string[]; // Array of retraction IDs to confirm
}

interface RetractionMatch {
  retraction: {
    id: string;
    title: string;
    journal?: string;
    author?: string;
    authors?: string[];
    institution?: string;
    country?: string;
    reason?: string;
    retractionDate?: string;
    originalPaperDoi?: string;
    originalPaperPubmedId?: string;
    urls?: string;
    matchLevel?: string;
  };
  confidence: number;
  matchReason: string;
  matchMethod: string;
  matchedAuthor?: string;
}

// Publication rate thresholds (papers per year)
const NORMAL_RATE = 8;
const ELEVATED_RATE = 15;
const SUSPICIOUS_RATE = 25;
const EXTREME_RATE = 40;

// Normalize DOI for comparison
function normalizeDOI(doi: string): string {
  if (!doi) return '';
  return doi.toLowerCase().replace(/^https?:\/\/doi\.org\//i, '').trim();
}

// Fuzzy title matching - returns similarity score 0-1
function fuzzyTitleMatch(title1: string, title2: string): number {
  if (!title1 || !title2) return 0;
  
  const normalize = (s: string) => s.toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  
  const t1 = normalize(title1);
  const t2 = normalize(title2);
  
  if (t1 === t2) return 1.0;
  if (t1.includes(t2) && t2.includes(t1)) return 0.9;
  
  const words1 = new Set(t1.split(' ').filter(w => w.length > 3));
  const words2 = new Set(t2.split(' ').filter(w => w.length > 3));
  const intersection = [...words1].filter(w => words2.has(w)).length;
  const union = new Set([...words1, ...words2]).size;
  
  return union > 0 ? intersection / union : 0;
}

// Lightweight string distance for name fuzziness
// Optimized levenshtein with early termination for threshold-based comparisons
function levenshtein(a: string, b: string, maxDist = Infinity): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  
  // Early exit if length difference exceeds threshold
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  
  // Use single array optimization for O(n) space
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  
  for (let j = 0; j <= n; j++) prev[j] = j;
  
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    let minInRow = i;
    
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      minInRow = Math.min(minInRow, curr[j]);
    }
    
    // Early termination: if minimum in row exceeds threshold, no point continuing
    if (minInRow > maxDist) return maxDist + 1;
    
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

// Jaro-Winkler similarity for more accurate name matching (0-1, higher = more similar)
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

  // Winkler modification - bonus for common prefix
  let prefix = 0;
  for (let i = 0; i < Math.min(4, Math.min(len1, len2)); i++) {
    if (s1[i] === s2[i]) prefix++;
    else break;
  }

  return jaro + prefix * 0.1 * (1 - jaro);
}

// Soundex phonetic algorithm for name matching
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
  // remove parenthetical accolades / descriptors
  let cleaned = raw.replace(PAREN_CONTENT, ' ');
  // strip titles/honorifics
  cleaned = cleaned.replace(TITLE_PATTERN, ' ');
  // collapse spaces
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  return cleaned;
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

function namesRoughlyMatch(
  a: { first: string; last: string; tokens: string[] } | null,
  b: { first: string; last: string; tokens: string[] } | null,
): boolean {
  if (!a || !b) return false;
  const lastClose = a.last === b.last || levenshtein(a.last, b.last, 1) <= 1;
  if (!lastClose) return false;

  const firstInitial = a.first[0];
  const firstClose =
    a.first === b.first ||
    levenshtein(a.first, b.first, 1) <= 1 ||
    Boolean(firstInitial && b.first.startsWith(firstInitial));

  return firstClose;
}

// Author name matching (stricter: require close last name + close first/initial; handles multi-author fields)
function authorNameMatches(researcherName: string, retractionAuthor: string): boolean {
  if (!researcherName || !retractionAuthor) return false;

  const researcher = parseName(researcherName);
  if (!researcher) return false;

  // Support multiple authors stored in a single field (comma/semicolon/pipe separated)
  const candidates = retractionAuthor
    .split(/[;|,]/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const cand of candidates) {
    const parsed = parseName(cand);
    if (namesRoughlyMatch(researcher, parsed)) {
      return true;
    }
  }

  // Fallback: try the whole string if not already matched
  const parsedWhole = parseName(retractionAuthor);
  return namesRoughlyMatch(researcher, parsedWhole);
}

// Institution matching (slightly stricter to reduce false positives)
function institutionMatches(affiliation: string | undefined, retractionInstitution: string | undefined): boolean {
  if (!affiliation || !retractionInstitution) return false;

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  const aff = normalize(affiliation);
  const inst = normalize(retractionInstitution);
  const keywords = inst.split(' ').filter(w => w.length > 4);
  const matchCount = keywords.filter(k => aff.includes(k)).length;

  return keywords.length > 1 && matchCount >= 2;
}

// Journal matching
function journalMatches(pubJournal: string | undefined, retractionJournal: string | undefined): boolean {
  if (!pubJournal || !retractionJournal) return false;

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  const j1 = normalize(pubJournal);
  const j2 = normalize(retractionJournal);

  return j1.includes(j2.slice(0, 20)) || j2.includes(j1.slice(0, 20));
}

// Get severity multiplier based on retraction reason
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

// Determine author position penalty
function getAuthorPositionPenalty(
  researcherName: string,
  authorField: string | undefined
): number {
  if (!authorField) return 15; // Default middle ground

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
      // Middle author
      return 10;
    }
  }
  return 10; // Default to middle author penalty
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      type,
      value,
      selectedScholarId,
      selectedRetractionAuthor,
      skipRetractionCheck,
      confirmedRetractions
    }: AnalyzeRequest = await req.json();
    
    console.log('=== Analyzing Researcher ===');
    console.log({ type, value, selectedScholarId, selectedRetractionAuthor, skipRetractionCheck, confirmedRetractions });

    const serpApiKey = Deno.env.get('SERP_API_KEY');
    if (!serpApiKey) {
      return new Response(
        JSON.stringify({
          error: true,
          message: 'API configuration error. Please contact support.',
          code: 'MISSING_API_KEY'
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Extract Scholar ID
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
      return new Response(
        JSON.stringify({
          error: true,
          message: 'Invalid input. Please provide a valid Google Scholar URL or ID.',
          code: 'INVALID_INPUT'
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch author profile
    console.log('Fetching author profile...\n');
    const authorUrl = `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${scholarId}&api_key=${serpApiKey}`;

    const authorResponse = await fetch(authorUrl);

    if (!authorResponse.ok) {
      if (authorResponse.status === 429) {
        return new Response(
          JSON.stringify({
            error: true,
            message: 'Too many requests. Please wait 2 minutes and try again.',
            code: 'RATE_LIMIT'
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          error: true,
          message: 'Researcher not found. Please check the Scholar ID.',
          code: 'NOT_FOUND'
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authorData = await authorResponse.json();

    if (authorData.error) {
      return new Response(
        JSON.stringify({
          error: true,
          message: 'Researcher not found. Please check the Scholar ID.',
          code: 'NOT_FOUND'
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Author:', authorData.author?.name);
    console.log('Fetching publications...\n');

    const allArticles: any[] = [];
    let start = 0;
    const pageSize = 100;
    let hasMore = true;

    while (hasMore) {
      const citationsUrl = `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${scholarId}&view_op=list_works&start=${start}&num=${pageSize}&api_key=${serpApiKey}`;

      const citationsResponse = await fetch(citationsUrl);

      if (!citationsResponse.ok) {
        if (citationsResponse.status === 429) {
          console.log('Rate limited during pagination');
          break;
        }
        break;
      }

      const citationsData = await citationsResponse.json();
      const articles = citationsData.articles || [];
      allArticles.push(...articles);

      console.log(`Fetched ${articles.length} articles (total: ${allArticles.length})\n`);

      if (articles.length < pageSize) {
        hasMore = false;
      } else {
        start += pageSize;
        if (start > 2000) {
          console.log('Reached max pagination limit');
          hasMore = false;
        }
      }
    }

    console.log(`Total publications: ${allArticles.length}\n`);

    // Process data
    const name = authorData.author?.name || 'Unknown Researcher';
    const affiliation = authorData.author?.affiliations || '';
    const citations = authorData.cited_by?.table?.[0]?.citations?.all || 0;
    const hIndex = authorData.cited_by?.table?.[1]?.h_index?.all || 0;
    const articles = allArticles;

    let missingDataPenalty = 0;
    const missingComponents: string[] = [];

    // Build collaboration network
    const collaborationMap = new Map<string, number>();
    collaborationMap.set(name, articles.length);
    articles.forEach((article: any) => {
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
    articles.forEach((article: any) => {
      const publicationVenue = article.publication || '';

      const fieldKeywords: { [key: string]: string[] } = {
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

    // Analyze journal quality
    const journalMap = new Map<string, { count: number, tier: string }>();
    articles.forEach((article: any) => {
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

    // Publication timeline
    const publicationsByYear: { [key: string]: number } = {};
    let totalPublications = 0;

    articles.forEach((article: any) => {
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

    // Citation analysis
    const sortedArticles = [...articles].sort((a, b) =>
      (b.cited_by?.value || 0) - (a.cited_by?.value || 0)
    );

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
      const totalCitations = paper.citations || 0;
      const yearsSince = Math.max(1, currentYear - paperYear);

      const trend = [];
      for (let i = 0; i <= Math.min(yearsSince, 10); i++) {
        const year = paperYear + i;
        const progress = i / yearsSince;
        const cumulativeCitations = Math.round(totalCitations * Math.pow(progress, 0.7));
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
      const count = articles.filter((article: any) => {
        const cites = article.cited_by?.value ?? 0;
        return cites >= range.min && cites <= range.max;
      }).length;
      citationDistribution.push({ range: range.label, count });
    }

    // Publication anomaly detection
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
        publicationStatus = publicationStatus === 'danger' ? 'danger' : 'warning';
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

    // ============================================
    // RETRACTION MATCHING WITH DISAMBIGUATION
    // ============================================

    console.log('Checking retraction database...\n');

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

      return Array.from(variants)
        .map((v) => v.trim())
        .filter(Boolean);
    };

    const authorFilters = buildAuthorSearch(name);

    const articleDois = Array.from(
      new Set(
        (articles || [])
          .map((a: any) => normalizeDOI(a.doi || a.DOI || ''))
          .filter((d: string) => !!d),
      ),
    );

    const articlePubmedIds = Array.from(
      new Set(
        (articles || [])
          .map((a: any) => String(a.pubmedId || a.pubmed_id || '').trim())
          .filter((p: string) => !!p),
      ),
    );

    let allRetractions: any[] = [];
    let retractionsError: any = null;

    if (authorFilters.length === 0 && articleDois.length === 0 && articlePubmedIds.length === 0) {
      // No plausible filters; skip retraction lookup to avoid heavy scans
      allRetractions = [];
    } else {
      let retractionQuery = supabase
        .from('retractions')
        .select(
          'id,title,journal,author,institution,country,reason,retraction_date,original_paper_doi,original_paper_pubmed_id,original_paper_date,subject,urls',
        )
        .limit(300);

      const orParts: string[] = [];

      if (authorFilters.length > 0) {
        orParts.push(
          ...authorFilters.map((v) => `author.ilike.%${v.replace(/%/g, '')}%`),
        );
      }

      if (articleDois.length > 0) {
        orParts.push(...articleDois.map((d) => `original_paper_doi.eq.${d}`));
      }

      if (articlePubmedIds.length > 0) {
        orParts.push(...articlePubmedIds.map((p) => `original_paper_pubmed_id.eq.${p}`));
      }

      if (orParts.length > 0) {
        retractionQuery = retractionQuery.or(orParts.join(','));
      }

      const { data, error } = await retractionQuery;
      allRetractions = data || [];
      retractionsError = error;
    }

    // Fallback: if nothing matched but we have a last name, try a lean last-name ilike query
    if (allRetractions.length === 0) {
      const lastName = parseName(name)?.last;
      if (lastName) {
        const { data: fallbackData, error: fallbackErr } = await supabase
          .from('retractions')
          .select(
            'id,title,journal,author,institution,country,reason,retraction_date,original_paper_doi,original_paper_pubmed_id,original_paper_date,subject,urls',
          )
          .ilike('author', `%${lastName}%`)
          .limit(120);

        if (!fallbackErr && fallbackData) {
          allRetractions = fallbackData;
        }
      }
    }

    if (retractionsError) {
      console.error('Error querying retractions:', retractionsError);
    }

    console.log(`Searching ${allRetractions.length} retraction records\n`);

    const normalizedArticles: Array<{
      title: string;
      titleWords: Set<string>;
      doi: string;
      pubmedId: string;
      year: number;
      journal: string;
    }> = articles.slice(0, 50).map((a: any) => ({
      title: normalizeAscii(a.title || '').replace(/\s+/g, ' ').trim(),
      titleWords: new Set((a.title || '').toLowerCase().split(/\s+/).filter((w: string) => w.length > 3)),
      doi: normalizeDOI(a.doi || a.DOI || ''),
      pubmedId: String(a.pubmedId || a.pubmed_id || '').trim(),
      year: parseInt(a.year || '0', 10),
      journal: (a.publication || '').toLowerCase()
    }));

    const titleSimilarity = (a: string | null, b: string | null): number => {
      if (!a || !b) return 0;
      const clean = (s: string) => normalizeAscii(s).replace(/\s+/g, ' ').trim();
      const aa = clean(a);
      const bb = clean(b);
      
      // Quick exact match check
      if (aa === bb) return 1.0;
      
      // Quick word overlap for fast rejection (cheaper than levenshtein)
      const words1 = new Set(aa.split(' ').filter(w => w.length > 3));
      const words2 = new Set(bb.split(' ').filter(w => w.length > 3));
      const overlap = [...words1].filter(w => words2.has(w)).length;
      const maxWords = Math.max(words1.size, words2.size) || 1;
      const wordSimilarity = overlap / maxWords;
      
      // If word overlap is very low, don't bother with expensive levenshtein
      if (wordSimilarity < 0.3) return wordSimilarity;
      
      // Only compute levenshtein for promising matches
      const maxLen = Math.max(aa.length, bb.length) || 1;
      const maxDist = Math.floor(maxLen * 0.5); // Reject if more than 50% different
      const dist = levenshtein(aa, bb, maxDist);
      return dist > maxDist ? wordSimilarity : 1 - dist / maxLen;
    };

    const getYear = (v: string | null | undefined): number | null => {
      if (!v) return null;
      const d = new Date(v);
      if (!isNaN(d.getTime())) return d.getFullYear();
      const parts = v.split(/[\/\-]/).map((p) => parseInt(p.trim(), 10));
      if (parts.length === 3) {
        return parts[0] > 1000 ? parts[0] : parts[2];
      }
      return null;
    };

    const commonLastNames = new Set([
      'smith', 'johnson', 'williams', 'brown', 'jones', 'garcia', 'miller', 'davis', 'rodriguez', 'martinez',
      'hernandez', 'lopez', 'gonzalez', 'wilson', 'anderson', 'thomas', 'taylor', 'moore', 'jackson', 'martin',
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

        const lastMatch = parsed.last === researcher.last || levenshtein(parsed.last, researcher.last, 1) <= 1;
        const firstMatch = parsed.first === researcher.first || levenshtein(parsed.first, researcher.first, 1) <= 1;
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

    const subjectMatch = (subject: string | null | undefined, maybeSubject: string | null | undefined) => {
      if (!subject || !maybeSubject) return false;
      const a = normalizeAscii(subject).split(' ');
      const b = normalizeAscii(maybeSubject).split(' ');
      const overlap = a.filter((w) => w.length > 3 && b.includes(w)).length;
      return overlap >= 1;
    };

    // Pre-compute researcher data ONCE outside the loop
    const researcherParsed = parseName(name);
    const researcherFirstNorm = researcherParsed?.first?.toLowerCase().trim() || '';
    const researcherLastNorm = researcherParsed?.last?.toLowerCase().trim() || '';
    const researcherLastSoundex = researcherParsed ? soundex(researcherParsed.last) : '';

    const matchLevelForRetraction = (retraction: any): RetractionMatch | null => {
      const authors = splitAuthors(retraction.author);
      const { full, last, lastInitial, matched } = authorMatchInfo(name, retraction.author);

      // ============================================
      // ADVANCED MULTI-SIGNAL WEIGHTED SCORING
      // ============================================

      // Signal 1: DOI match (definitive) - use pre-computed normalized data
      const retractionDoi = normalizeDOI(retraction.original_paper_doi || '');
      const doiMatch = retractionDoi && normalizedArticles.some(a => a.doi && a.doi === retractionDoi);

      // Signal 2: PubMed ID match (definitive)
      const retractionPubmed = String(retraction.original_paper_pubmed_id || '').trim();
      const pubmedMatch = retractionPubmed && normalizedArticles.some(a => a.pubmedId && a.pubmedId === retractionPubmed);

      if (doiMatch || pubmedMatch) {
        return {
          retraction: {
            id: retraction.id,
            title: retraction.title || 'Unknown Title',
            journal: retraction.journal,
            author: retraction.author,
            authors,
            institution: retraction.institution,
            country: retraction.country,
            reason: retraction.reason,
            retractionDate: retraction.retraction_date,
            originalPaperDoi: retraction.original_paper_doi,
            originalPaperPubmedId: retraction.original_paper_pubmed_id,
            urls: retraction.urls,
            matchLevel: 'Definitive',
          },
          confidence: 100,
          matchReason: doiMatch ? '✓ DOI exactly matches publication' : '✓ PubMed ID exactly matches publication',
          matchMethod: 'Definitive',
          matchedAuthor: matched || retraction.author,
        };
      }

      // ============================================
      // MULTI-SIGNAL SCORING FOR NON-DEFINITIVE MATCHES
      // ============================================

      let signals: { name: string; weight: number; score: number; detail: string }[] = [];

      // Signal 3: Title similarity (using pre-computed normalized articles)
      const retractionTitleNorm = normalizeAscii(retraction.title || '').replace(/\s+/g, ' ').trim();
      let titleSim = 0;
      
      for (const article of normalizedArticles) {
        if (!article.title) continue;
        // Quick exact check first
        if (article.title === retractionTitleNorm) {
          titleSim = 1.0;
          break;
        }
        // Word overlap for fast similarity
        const retractionWords = new Set(retractionTitleNorm.split(' ').filter(w => w.length > 3));
        const overlap = [...article.titleWords].filter(w => retractionWords.has(w)).length;
        const maxWords = Math.max(article.titleWords.size, retractionWords.size) || 1;
        const sim = overlap / maxWords;
        if (sim > titleSim) titleSim = sim;
        if (titleSim > 0.8) break; // Good enough, stop searching
      }

      if (titleSim > 0) {
        signals.push({
          name: 'title',
          weight: titleSim > 0.9 ? 30 : titleSim > 0.7 ? 20 : titleSim > 0.5 ? 10 : 5,
          score: titleSim,
          detail: `Title similarity: ${(titleSim * 100).toFixed(0)}%`
        });
      }

      // Signal 4: Full name match using Jaro-Winkler - STRICT MATCHING
      let bestNameScore = 0;
      let bestNameMatch = '';

      for (const authorInRetraction of authors) {
        const parsed = parseName(authorInRetraction);
        if (!parsed || !researcherParsed) continue;

        // Use pre-computed researcher values
        const parsedLastNorm = parsed.last.toLowerCase().trim();
        const parsedFirstNorm = parsed.first.toLowerCase().trim();

        // Calculate name similarity
        const lastNameJW = jaroWinkler(researcherLastNorm, parsedLastNorm);
        const firstNameJW = jaroWinkler(researcherFirstNorm, parsedFirstNorm);
        const lastNameSoundexMatch = researcherLastSoundex === soundex(parsed.last);
        const firstInitialMatch = researcherFirstNorm[0] === parsedFirstNorm[0];

        // Check for EXACT last name match (case-insensitive)
        const exactLastNameMatch = researcherLastNorm === parsedLastNorm;
        const exactFirstNameMatch = researcherFirstNorm === parsedFirstNorm;

        // STRICT scoring - require near-exact matches
        let nameScore = 0;

        // Level 1: Exact full name match
        if (exactLastNameMatch && exactFirstNameMatch) {
          nameScore = 1.0; // Perfect match
        }
        // Level 2: Exact last name + first name very similar (>0.9)
        else if (exactLastNameMatch && firstNameJW > 0.9) {
          nameScore = 0.95;
        }
        // Level 3: Exact last name + first initial match
        else if (exactLastNameMatch && firstInitialMatch) {
          nameScore = 0.85;
        }
        // Level 4: Very similar last name (>0.95) + similar first name (>0.85)
        else if (lastNameJW > 0.95 && firstNameJW > 0.85) {
          nameScore = 0.80;
        }
        // Level 5: Very similar last name (>0.95) + first initial
        else if (lastNameJW > 0.95 && firstInitialMatch) {
          nameScore = 0.70;
        }
        // Below 0.70 - not a reliable match

        if (nameScore > bestNameScore) {
          bestNameScore = nameScore;
          bestNameMatch = authorInRetraction;
        }
      }

      if (bestNameScore >= 0.85) {
        signals.push({
          name: 'fullName',
          weight: 35, // Increased weight for strong name matches
          score: bestNameScore,
          detail: `Full name match: ${(bestNameScore * 100).toFixed(0)}%`
        });
      } else if (bestNameScore >= 0.70) {
        signals.push({
          name: 'lastName',
          weight: 20, // Lower weight for weaker matches
          score: bestNameScore,
          detail: `Name similarity: ${(bestNameScore * 100).toFixed(0)}%`
        });
      }
      // Below 0.70 - DO NOT add to signals, too risky

      // Signal 5: Institution match
      const instMatch = institutionMatches(affiliation, retraction.institution);
      if (instMatch) {
        signals.push({
          name: 'institution',
          weight: 20,
          score: 1,
          detail: `Institution matches: ${retraction.institution}`
        });
      }

      // Signal 6: Journal match
      const journalMatch = articles.some((article: any) =>
        journalMatches(article.publication, retraction.journal)
      );
      if (journalMatch) {
        signals.push({
          name: 'journal',
          weight: 15,
          score: 1,
          detail: `Published in same journal: ${retraction.journal}`
        });
      }

      // Signal 7: Year match (retraction year within researcher's publication career)
      const retractionYear = getYear(retraction.original_paper_date) ||
        getYear(retraction.retraction_date);
      const publicationYears = articles
        .map((a: any) => parseInt(a.year || '0', 10))
        .filter((y: number) => y > 1900 && y < 2100);

      let yearMatch = false;
      let yearMatchDetail = '';

      if (retractionYear && publicationYears.length > 0) {
        const minYear = Math.min(...publicationYears);
        const maxYear = Math.max(...publicationYears);

        // Year must be within career range + 2 year buffer
        if (retractionYear >= minYear - 2 && retractionYear <= maxYear + 2) {
          yearMatch = true;
          yearMatchDetail = `Year ${retractionYear} within career range (${minYear}-${maxYear})`;

          // Check if exact year match exists
          const exactYearMatch = publicationYears.some((y: number) => Math.abs(y - retractionYear) <= 1);
          signals.push({
            name: 'year',
            weight: exactYearMatch ? 15 : 8,
            score: 1,
            detail: yearMatchDetail
          });
        }
      }

      // Signal 8: Research field/subject overlap
      const researcherSubjects = new Set(
        articles.flatMap((a: any) =>
          (a.title || '').toLowerCase().split(/\s+/).filter((w: string) => w.length > 5)
        ));

      const retractionSubjectWords = (retraction.subject || '').toLowerCase().split(/\s+/).filter((w: string) => w.length > 4);
      const fieldOverlap = retractionSubjectWords.filter((w: string) => researcherSubjects.has(w)).length;

      if (fieldOverlap >= 2) {
        signals.push({
          name: 'field',
          weight: 10,
          score: Math.min(fieldOverlap / 3, 1),
          detail: `Research field overlap: ${fieldOverlap} matched keywords`
        });
      }

      // ============================================
      // CALCULATE COMPOSITE CONFIDENCE SCORE
      // ============================================

      const totalWeight = signals.reduce((sum, s) => sum + s.weight, 0);
      const weightedScore = signals.reduce((sum, s) => sum + (s.weight * s.score), 0);
      const maxPossibleWeight = 100; // DOI would be definitive

      // Normalize to 0-100 scale, with minimum requirement thresholds
      let confidence = totalWeight > 0 ? (weightedScore / maxPossibleWeight) * 100 : 0;

      // Apply penalties and bonuses
      const lastToken = parseName(matched || retraction.author || '')?.last?.toLowerCase() || '';
      const isCommonName = commonLastNames.has(lastToken);

      // Penalty for common names without strong corroborating evidence
      if (isCommonName && !signals.some(s => s.name === 'fullName' || s.name === 'institution')) {
        confidence *= 0.5;
      }

      // Penalty for no year match when year is available
      if (retractionYear && publicationYears.length > 0 && !yearMatch) {
        confidence *= 0.6; // 40% penalty for year mismatch
      }

      // Require minimum evidence threshold
      const hasStrongNameEvidence = signals.some(s => s.name === 'fullName' && s.score >= 0.85);
      const hasWeakNameEvidence = signals.some(s => (s.name === 'fullName' || s.name === 'lastName') && s.score >= 0.70);
      const hasMultipleSignals = signals.length >= 2;

      // CRITICAL: Must have at least a name match to be considered valid
      // Institution + journal matches alone are NOT sufficient (too many false positives)
      if (!hasStrongNameEvidence && !hasWeakNameEvidence) {
        return null; // Reject completely if no name evidence
      }

      // If only weak name evidence, require multiple supporting signals
      if (!hasStrongNameEvidence && hasWeakNameEvidence && !hasMultipleSignals) {
        confidence = Math.min(confidence, 40); // Cap at 40% for weak matches
      }

      // Don't return matches below 65% confidence - they're too unreliable
      if (confidence < 65) {
        return null;
      }

      // Cap at 98% for non-definitive matches
      confidence = Math.min(confidence, 98);

      // Determine match level based on confidence
      let matchLevel: string;
      if (confidence >= 90) {
        matchLevel = 'Very High';
      } else if (confidence >= 75) {
        matchLevel = 'High';
      } else if (confidence >= 60) {
        matchLevel = 'Moderate';
      } else {
        matchLevel = 'Low';
      }

      // Build detailed match reason
      const matchReasonParts = signals.map(s => s.detail);
      const matchReason = matchReasonParts.length > 0
        ? `Matched by: ${matchReasonParts.join(', ')}`
        : 'Matched by: Last name similarity';

      return {
        retraction: {
          id: retraction.id,
          title: retraction.title || 'Unknown Title',
          journal: retraction.journal,
          author: retraction.author,
          authors,
          institution: retraction.institution,
          country: retraction.country,
          reason: retraction.reason,
          retractionDate: retraction.retraction_date,
          originalPaperDoi: retraction.original_paper_doi,
          originalPaperPubmedId: retraction.original_paper_pubmed_id,
          urls: retraction.urls,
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

    console.log(`Found ${allMatches.length} potential retraction matches\n`);

    // Disambiguation step: only if non-Level1 matches exist and user has not confirmed/opted out
    const needsDisambiguation = disambiguationPool.length > 0 &&
      !confirmedRetractions &&
      !skipRetractionCheck &&
      !selectedRetractionAuthor;

    if (needsDisambiguation) {
      console.log('Disambiguation needed - returning matches for user selection\n');
      return new Response(
        JSON.stringify({
          needsDisambiguation: true,
          retractionMatches: disambiguationPool.slice(0, 50),
          researcherName: name,
          scholarId,
          totalMatches: disambiguationPool.length,
          autoAccepted: autoAccepted,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Determine confirmed list
    let confirmedRetractionList: RetractionMatch[] = [...autoAccepted];

    if (confirmedRetractions && confirmedRetractions.length > 0) {
      const selected = allMatches.filter((m) => confirmedRetractions.includes(m.retraction.id));
      confirmedRetractionList = [...autoAccepted, ...selected];
    }

    const allConfirmedRetractions = [...confirmedRetractionList];
    const retractions = allConfirmedRetractions.length;
    const highConfidenceRetractions = allConfirmedRetractions.filter(r => r.confidence >= 80).length;
    const needsReviewCount = allConfirmedRetractions.filter(r => r.confidence < 80 && r.confidence >= 50).length;

    // Build retraction timeline
    const retractionTimelineMap = new Map<number, { count: number; papers: any[] }>();

    allConfirmedRetractions.forEach((match) => {
      const year = match.retraction.retractionDate
        ? new Date(match.retraction.retractionDate).getFullYear()
        : currentYear;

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
        year: m.retraction.retractionDate ? new Date(m.retraction.retractionDate).getFullYear() : 0,
        reason: m.retraction.reason || 'Found in Retraction Watch database',
        link: m.retraction.urls,
        retractionDate: m.retraction.retractionDate,
        matchSource: 'database' as const,
        matchMethod: m.matchMethod,
        matchConfidence: m.confidence >= 80 ? 'high' : m.confidence >= 60 ? 'medium' : 'low' as const,
        needsReview: m.confidence < 80,
      })),
      timeline: retractionTimeline,
      highConfidenceCount: highConfidenceRetractions,
      needsReviewCount: needsReviewCount,
    };

    // Improved Scoring - Retraction score with position and severity
    let retractionScore = 95;
    let retractionStatus: 'good' | 'warning' | 'danger' = 'good';
    let retractionPenaltyBreakdown: string[] = [];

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

    // Self-citation scoring (estimate based on collaboration network)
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

    // Citation quality score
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

    // Calculate weighted overall score
    const criteria = [
      {
        name: 'Retraction History',
        score: retractionScore,
        status: retractionStatus,
        evidence: retractions > 0 ? `${retractions} retraction(s) detected (${highConfidenceRetractions} high confidence)` : 'No retractions found in Retraction Watch database',
        weight: 0.40,
        available: true,
        breakdown: retractionPenaltyBreakdown,
      },
      {
        name: 'Publication Behavior',
        score: publicationAnomalyScore,
        status: publicationStatus,
        evidence: publicationAvailable ? publicationAnomalyReason : 'No publication data available',
        weight: 0.30,
        available: publicationAvailable,
      },
      {
        name: 'Citation Quality',
        score: citationQualityScore,
        status: citationStatus,
        evidence: citationAvailable ? `h-index: ${hIndex}, ${citations.toLocaleString()} citations, ${citationsPerPaper.toFixed(1)}/paper${selfCitationBonus !== 0 ? ` (self-citation adj: ${selfCitationBonus > 0 ? '+' : ''}${selfCitationBonus})` : ''}` : 'Insufficient citation data',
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

    let scoreCategory: 'green' | 'yellow' | 'red' = 'green';
    if (overallScore >= 75) scoreCategory = 'green';
    else if (overallScore >= 50) scoreCategory = 'yellow';
    else scoreCategory = 'red';

    // Build scoring explanation
    let scoringExplanation = `Research Integrity Score: ${overallScore}/100 (${scoreCategory.toUpperCase()})\n\n`;
    scoringExplanation += `Score Breakdown:\n\n`;

    criteria.forEach(criterion => {
      const contribution = (criterion.score * criterion.weight).toFixed(1);
      scoringExplanation += `• ${criterion.name} (${(criterion.weight * 100).toFixed(0)}% weight): ${criterion.score}/100 → contributes ${contribution} pts\n`;
      scoringExplanation += `  ${criterion.evidence}\n`;
      if (criterion.breakdown && criterion.breakdown.length > 0) {
        criterion.breakdown.forEach(b => {
          scoringExplanation += `    - ${b}\n`;
        });
      }
      scoringExplanation += '\n';
    });

    if (missingDataPenalty > 0) {
      scoringExplanation += `⚠ Missing Data Penalty: -${missingDataPenalty} points\n`;
    }

    // Build evidence list
    const evidence: Array<{
      title: string;
      type: 'concern' | 'warning' | 'positive';
      description: string;
      link?: string;
    }> = [];

    if (avgPublicationsPerYear > SUSPICIOUS_RATE) {
      evidence.push({
        title: 'Unusually High Publication Rate',
        type: 'concern',
        description: `${avgPublicationsPerYear.toFixed(1)} publications/year significantly exceeds typical rates.`,
      });
    } else if (avgPublicationsPerYear > ELEVATED_RATE) {
      evidence.push({
        title: 'Elevated Publication Rate',
        type: 'warning',
        description: `${avgPublicationsPerYear.toFixed(1)} publications/year is above typical academic output.`,
      });
    } else if (publicationStatus === 'good' && totalPublications > 0) {
      evidence.push({
        title: 'Consistent Publication Pattern',
        type: 'positive',
        description: `Publication rate of ${avgPublicationsPerYear.toFixed(1)}/year shows steady output.`,
      });
    }

    if (citationStatus === 'good' && citations > 0) {
      evidence.push({
        title: 'Strong Citation Impact',
        type: 'positive',
        description: `h-index of ${hIndex} with ${citations.toLocaleString()} total citations.`,
      });
    }

    if (highestCitedPaper && highestCitedPaper.citations > 50) {
      evidence.push({
        title: 'High-Impact Publication',
        type: 'positive',
        description: `"${highestCitedPaper.title?.slice(0, 50)}..." has ${highestCitedPaper.citations.toLocaleString()} citations`,
        link: highestCitedPaper.link,
      });
    }

    if (retractions > 0) {
      evidence.push({
        title: 'Retractions Detected',
        type: 'concern',
        description: `${retractions} retracted publication(s) found (${highConfidenceRetractions} high confidence)`,
      });
    } else {
      evidence.push({
        title: 'No Retractions Found',
        type: 'positive',
        description: 'No retracted publications detected in Retraction Watch database',
      });
    }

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
      criteria: criteria.map(c => ({ ...c, breakdown: undefined })), // Remove breakdown for response size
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
      scoreBreakdown: {
        retractionPenalty: retractionPenaltyBreakdown,
        selfCitationAdjustment: selfCitationBonus,
        publicationRate: avgPublicationsPerYear,
        citationsPerPaper,
      },
    };

    console.log('Analysis complete:', { name, overallScore, scoreCategory, retractions });

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('=== Analysis Error ===');
    console.error(error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({
        error: true,
        message: 'An error occurred during analysis. Please try again.',
        details: errorMessage,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
