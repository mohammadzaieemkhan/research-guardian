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
  confirmedRetractions?: string[];
}

interface RetractionRecord {
  record_id: string;
  title: string;
  subject: string;
  institution: string;
  journal: string;
  publisher: string;
  country: string;
  author: string;
  urls: string;
  article_type: string;
  retraction_date: string;
  retraction_doi: string;
  retraction_pubmed_id: string;
  original_paper_date: string;
  original_paper_doi: string;
  original_paper_pubmed_id: string;
  retraction_nature: string;
  reason: string;
  paywalled: string;
  notes: string;
}

interface RetractionMatch {
  retraction: {
    id: string;
    title: string;
    journal?: string;
    author?: string;
    institution?: string;
    country?: string;
    reason?: string;
    retractionDate?: string;
    originalPaperDoi?: string;
    urls?: string;
  };
  confidence: number;
  matchReason: string;
  matchMethod: string;
}

// Publication rate thresholds (papers per year)
const NORMAL_RATE = 8;
const ELEVATED_RATE = 15;
const SUSPICIOUS_RATE = 25;
const EXTREME_RATE = 40;

// Cache for parsed CSV data (in-memory, per isolate)
let cachedRetractions: RetractionRecord[] | null = null;
let cacheTimestamp: number = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// Parse CSV line handling quoted fields
function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current.trim());
  
  return fields;
}

// Parse entire CSV content
function parseCSV(content: string): RetractionRecord[] {
  const lines = content.split('\n').filter(line => line.trim());
  if (lines.length < 2) return [];
  
  // Expected header order based on GitLab structure
  const headerLine = lines[0];
  const headers = parseCSVLine(headerLine);
  
  console.log(`CSV headers (${headers.length}): ${headers.slice(0, 10).join(', ')}...`);
  
  // Map header names to indices - normalize by removing spaces and lowercasing
  const headerMap: { [key: string]: number } = {};
  headers.forEach((h, i) => {
    // Store multiple variations for flexibility
    const normalized = h.toLowerCase().replace(/\s+/g, '');
    const withUnderscores = h.toLowerCase().replace(/\s+/g, '_');
    headerMap[normalized] = i;
    headerMap[withUnderscores] = i;
    headerMap[h.toLowerCase()] = i;
  });
  
  console.log(`Header map keys: ${Object.keys(headerMap).slice(0, 20).join(', ')}`);
  
  const records: RetractionRecord[] = [];
  
  for (let i = 1; i < lines.length; i++) {
    try {
      const fields = parseCSVLine(lines[i]);
      if (fields.length < 5) continue;
      
      const getValue = (...keys: string[]): string => {
        for (const key of keys) {
          const normalized = key.toLowerCase().replace(/\s+/g, '');
          const idx = headerMap[normalized];
          if (idx !== undefined && fields[idx]) {
            return fields[idx];
          }
        }
        return '';
      };
      
      records.push({
        record_id: getValue('Record ID', 'record_id', 'recordid') || `row-${i}`,
        title: getValue('Title', 'title'),
        subject: getValue('Subject', 'subject'),
        institution: getValue('Institution', 'institution'),
        journal: getValue('Journal', 'journal'),
        publisher: getValue('Publisher', 'publisher'),
        country: getValue('Country', 'country'),
        author: getValue('Author', 'author'),
        urls: getValue('URLS', 'urls', 'url'),
        article_type: getValue('ArticleType', 'article_type', 'articletype'),
        retraction_date: getValue('RetractionDate', 'retraction_date', 'retractiondate'),
        retraction_doi: getValue('RetractionDOI', 'retraction_doi', 'retractiondoi'),
        retraction_pubmed_id: getValue('RetractionPubMedID', 'retraction_pubmed_id'),
        original_paper_date: getValue('OriginalPaperDate', 'original_paper_date'),
        original_paper_doi: getValue('OriginalPaperDOI', 'original_paper_doi'),
        original_paper_pubmed_id: getValue('OriginalPaperPubMedID', 'original_paper_pubmed_id'),
        retraction_nature: getValue('RetractionNature', 'retraction_nature'),
        reason: getValue('Reason', 'reason'),
        paywalled: getValue('Paywalled', 'paywalled'),
        notes: getValue('Notes', 'notes'),
      });
    } catch (e) {
      console.error(`Error parsing line ${i}:`, e);
    }
  }
  
  console.log(`Successfully parsed ${records.length} records`);
  if (records.length > 0) {
    console.log(`Sample record author: "${records[0].author}", title: "${records[0].title?.slice(0, 50)}..."`);
  }
  
  return records;
}

// Fetch and parse retraction data from storage
async function getRetractionData(supabase: any): Promise<RetractionRecord[]> {
  const now = Date.now();
  
  // Return cached data if still valid
  if (cachedRetractions && (now - cacheTimestamp) < CACHE_TTL_MS) {
    console.log(`Using cached retraction data (${cachedRetractions.length} records)`);
    return cachedRetractions;
  }
  
  console.log('Fetching retraction CSV from storage...');
  
  const { data, error } = await supabase.storage
    .from('retraction-watch')
    .download('retraction_watch.csv');
  
  if (error) {
    console.error('Error downloading CSV:', error);
    throw new Error('Failed to load retraction database');
  }
  
  const csvText = await data.text();
  console.log(`Downloaded CSV: ${(csvText.length / 1024 / 1024).toFixed(2)} MB`);
  
  const records = parseCSV(csvText);
  console.log(`Parsed ${records.length} retraction records`);
  
  // Cache the parsed data
  cachedRetractions = records;
  cacheTimestamp = now;
  
  return records;
}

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
  if (t1.includes(t2) || t2.includes(t1)) return 0.9;
  
  const words1 = new Set(t1.split(' ').filter(w => w.length > 3));
  const words2 = new Set(t2.split(' ').filter(w => w.length > 3));
  const intersection = [...words1].filter(w => words2.has(w)).length;
  const union = new Set([...words1, ...words2]).size;
  
  return union > 0 ? intersection / union : 0;
}

// Author name matching
function authorNameMatches(researcherName: string, retractionAuthor: string): boolean {
  if (!researcherName || !retractionAuthor) return false;
  
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, '').trim();
  const researcherNorm = normalize(researcherName);
  const retractionNorm = normalize(retractionAuthor);
  
  const researcherParts = researcherNorm.split(' ').filter(p => p.length > 1);
  const matchingParts = researcherParts.filter(part => retractionNorm.includes(part));
  
  return matchingParts.length >= 2;
}

// Institution matching
function institutionMatches(affiliation: string | undefined, retractionInstitution: string | undefined): boolean {
  if (!affiliation || !retractionInstitution) return false;
  
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  const aff = normalize(affiliation);
  const inst = normalize(retractionInstitution);
  
  const keywords = inst.split(' ').filter(w => w.length > 4);
  const matchCount = keywords.filter(k => aff.includes(k)).length;
  
  return matchCount >= 2;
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
    console.log('Fetching author profile...');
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

    // Fetch ALL publications with pagination
    console.log('Fetching publications...');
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

      console.log(`Fetched ${articles.length} articles (total: ${allArticles.length})`);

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

    console.log(`Total publications: ${allArticles.length}`);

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
        const cites = article.cited_by?.value || 0;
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
    // RETRACTION MATCHING FROM STORAGE CSV
    // ============================================
    console.log('Loading retraction database from storage...');
    
    let allRetractions: RetractionRecord[] = [];
    try {
      allRetractions = await getRetractionData(supabase);
    } catch (err) {
      console.error('Failed to load retraction data:', err);
    }

    const retractionMatches: RetractionMatch[] = [];
    
    if (allRetractions.length > 0 && !skipRetractionCheck) {
      console.log(`Searching ${allRetractions.length} retraction records for "${name}"`);
      
      for (const retraction of allRetractions) {
        // Skip if not matching by name at all
        if (!authorNameMatches(name, retraction.author || '')) continue;
        
        let confidence = 0;
        let matchReason = '';
        let matchMethod = '';

        // DOI match = 99% confidence
        const doiMatch = articles.some((article: any) => 
          article.doi && retraction.original_paper_doi && 
          normalizeDOI(article.doi) === normalizeDOI(retraction.original_paper_doi)
        );
        
        if (doiMatch) {
          confidence = 99;
          matchReason = 'DOI matches exactly';
          matchMethod = 'DOI';
        } else {
          // Title similarity check
          let maxTitleSim = 0;
          for (const article of articles) {
            if (article.title && retraction.title) {
              const sim = fuzzyTitleMatch(article.title, retraction.title);
              maxTitleSim = Math.max(maxTitleSim, sim);
            }
          }
          
          if (maxTitleSim > 0.85) {
            confidence = 90;
            matchReason = `Title similarity: ${(maxTitleSim * 100).toFixed(0)}%`;
            matchMethod = 'Title';
          } else if (institutionMatches(affiliation, retraction.institution)) {
            confidence = 80;
            matchReason = 'Author + Institution match';
            matchMethod = 'Author+Institution';
          } else {
            // Check for journal match
            const hasJournalMatch = articles.some((article: any) => 
              journalMatches(article.publication, retraction.journal)
            );
            
            if (hasJournalMatch) {
              confidence = 75;
              matchReason = 'Author + Journal match';
              matchMethod = 'Author+Journal';
            } else {
              confidence = 50;
              matchReason = 'Author name only';
              matchMethod = 'Author';
            }
          }
        }

        if (confidence > 0) {
          retractionMatches.push({
            retraction: {
              id: retraction.record_id,
              title: retraction.title || 'Unknown Title',
              journal: retraction.journal,
              author: retraction.author,
              institution: retraction.institution,
              country: retraction.country,
              reason: retraction.reason,
              retractionDate: retraction.retraction_date,
              originalPaperDoi: retraction.original_paper_doi,
              urls: retraction.urls,
            },
            confidence,
            matchReason,
            matchMethod,
          });
        }
      }
    }

    // Sort by confidence descending
    retractionMatches.sort((a, b) => b.confidence - a.confidence);
    console.log(`Found ${retractionMatches.length} potential retraction matches`);

    // Check if disambiguation is needed
    const highConfidenceMatches = retractionMatches.filter(m => m.confidence > 60);
    const needsDisambiguation = highConfidenceMatches.length > 1 && 
      !confirmedRetractions && 
      !skipRetractionCheck &&
      !selectedRetractionAuthor;

    if (needsDisambiguation) {
      console.log('Disambiguation needed - returning matches for user selection');
      return new Response(
        JSON.stringify({
          needsDisambiguation: true,
          retractionMatches: retractionMatches.slice(0, 20),
          researcherName: name,
          scholarId,
          totalMatches: retractionMatches.length,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Determine which retractions to use for scoring
    let confirmedRetractionList: RetractionMatch[] = [];
    
    if (Array.isArray(confirmedRetractions)) {
      // User explicitly confirmed (or rejected with empty array)
      if (confirmedRetractions.length > 0) {
        confirmedRetractionList = retractionMatches.filter(m => 
          confirmedRetractions.includes(m.retraction.id)
        );
        console.log(`User confirmed ${confirmedRetractionList.length} retractions`);
      } else {
        // Empty array means user said "none match"
        confirmedRetractionList = [];
        console.log('User confirmed none of the retractions match');
      }
    } else if (skipRetractionCheck) {
      confirmedRetractionList = [];
      console.log('Skipping retraction check');
    } else {
      // Auto-select high confidence matches
      confirmedRetractionList = retractionMatches.filter(m => m.confidence >= 80);
      console.log(`Auto-selected ${confirmedRetractionList.length} high-confidence retractions`);
    }

    // Add keyword-based retractions from titles
    const retractionKeywords = ['retracted', 'retraction', 'withdrawn', 'correction'];
    const keywordRetractions = articles.filter((article: any) => {
      const title = (article.title || '').toLowerCase();
      return retractionKeywords.some(keyword => title.includes(keyword));
    }).map((article: any) => ({
      retraction: {
        id: `keyword-${article.title?.slice(0, 20)}`,
        title: article.title || 'Unknown',
        journal: article.publication,
      },
      confidence: 70,
      matchReason: 'Retraction keyword in title',
      matchMethod: 'Keyword',
    }));

    // Merge and dedupe
    const allConfirmedRetractions = [...confirmedRetractionList];
    for (const kr of keywordRetractions) {
      const alreadyExists = allConfirmedRetractions.some(r => 
        r.retraction.title.toLowerCase().slice(0, 30) === kr.retraction.title.toLowerCase().slice(0, 30)
      );
      if (!alreadyExists) {
        allConfirmedRetractions.push(kr);
      }
    }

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
      needsReviewCount,
    };

    // ============================================
    // SCORING
    // ============================================
    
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

    // Self-citation scoring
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
        evidence: retractions > 0 
          ? `${retractions} retraction(s) detected (${highConfidenceRetractions} high confidence)`
          : 'No retractions found in Retraction Watch database',
        weight: 0.40,
        available: true,
        breakdown: retractionPenaltyBreakdown,
      },
      {
        name: 'Publication Behavior',
        score: publicationAnomalyScore,
        status: publicationStatus,
        evidence: publicationAvailable 
          ? publicationAnomalyReason || `Average ${avgPublicationsPerYear.toFixed(1)} publications/year`
          : 'No publication data available',
        weight: 0.30,
        available: publicationAvailable,
      },
      {
        name: 'Citation Quality',
        score: citationQualityScore,
        status: citationStatus,
        evidence: citationAvailable
          ? `h-index: ${hIndex}, ${citations.toLocaleString()} citations, ${citationsPerPaper.toFixed(1)}/paper${selfCitationBonus !== 0 ? ` (self-citation adj: ${selfCitationBonus > 0 ? '+' : ''}${selfCitationBonus})` : ''}`
          : 'Insufficient citation data',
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

    let scoreCategory: 'green' | 'yellow' | 'red';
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
        description: `"${highestCitedPaper.title}" has ${highestCitedPaper.citations} citations`,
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
      criteria: criteria.map(c => ({ ...c, breakdown: undefined })),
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
