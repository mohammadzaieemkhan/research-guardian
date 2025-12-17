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
}

interface RetractionWatchAuthor {
  authorName: string;
  institution?: string;
  country?: string;
  retractionCount: number;
  matchConfidence: 'high' | 'medium' | 'low';
  matchReason: string;
  samplePapers: Array<{
    title: string;
    journal?: string;
    year?: number;
  }>;
}

// Publication rate thresholds (papers per year)
const NORMAL_RATE = 8;
const ELEVATED_RATE = 15;
const SUSPICIOUS_RATE = 25;
const EXTREME_RATE = 40;

// Retraction match confidence levels
interface RetractionMatch {
  matched: boolean;
  confidence: 'high' | 'medium' | 'low';
  method: string;
  needsReview?: boolean;
}

// Normalize DOI for comparison
function normalizeDOI(doi: string): string {
  if (!doi) return '';
  return doi.toLowerCase().replace(/^https?:\/\/doi\.org\//i, '').trim();
}

// Fuzzy title matching
function fuzzyTitleMatch(title1: string, title2: string): number {
  if (!title1 || !title2) return 0;
  
  const normalize = (s: string) => s.toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  
  const t1 = normalize(title1);
  const t2 = normalize(title2);
  
  if (t1 === t2) return 1.0;
  
  // Check if one contains the other (for truncated titles)
  if (t1.includes(t2) || t2.includes(t1)) return 0.9;
  
  // Word overlap ratio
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
  
  // Check if researcher name appears in retraction author field
  const researcherParts = researcherNorm.split(' ').filter(p => p.length > 1);
  const matchingParts = researcherParts.filter(part => retractionNorm.includes(part));
  
  // Require at least 2 parts match (e.g., first and last name)
  return matchingParts.length >= 2;
}

// Institution matching
function institutionMatches(affiliation: string | undefined, retractionInstitution: string | undefined): boolean {
  if (!affiliation || !retractionInstitution) return false;
  
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  const aff = normalize(affiliation);
  const inst = normalize(retractionInstitution);
  
  // Check for common institution keywords
  const keywords = inst.split(' ').filter(w => w.length > 4);
  const matchCount = keywords.filter(k => aff.includes(k)).length;
  
  return matchCount >= 2;
}

// Multi-signal retraction matching
function matchRetraction(
  publication: { title?: string; doi?: string; journal?: string },
  retractionRecord: any,
  researcherName: string,
  researcherAffiliation?: string
): RetractionMatch {
  // Priority 1: DOI Match (99% confidence)
  if (publication.doi && retractionRecord.original_paper_doi) {
    if (normalizeDOI(publication.doi) === normalizeDOI(retractionRecord.original_paper_doi)) {
      return { matched: true, confidence: 'high', method: 'DOI' };
    }
  }
  
  // Priority 2: Title Match (90% confidence)
  if (publication.title && retractionRecord.title) {
    const titleSimilarity = fuzzyTitleMatch(publication.title, retractionRecord.title);
    if (titleSimilarity > 0.85) {
      return { matched: true, confidence: 'high', method: 'title' };
    }
  }
  
  // Priority 3: Author + Institution (75% confidence)
  if (authorNameMatches(researcherName, retractionRecord.author) &&
      institutionMatches(researcherAffiliation, retractionRecord.institution)) {
    // Additional check: journal match for higher confidence
    if (publication.journal && retractionRecord.journal) {
      const journalMatch = publication.journal.toLowerCase().includes(retractionRecord.journal.toLowerCase().slice(0, 20)) ||
                          retractionRecord.journal.toLowerCase().includes(publication.journal.toLowerCase().slice(0, 20));
      if (journalMatch) {
        return { matched: true, confidence: 'medium', method: 'author+institution+journal' };
      }
    }
    return { matched: true, confidence: 'medium', method: 'author+institution' };
  }
  
  // Priority 4: Author + Journal (70% confidence)
  if (authorNameMatches(researcherName, retractionRecord.author) &&
      publication.journal && retractionRecord.journal) {
    const journalMatch = publication.journal.toLowerCase().includes(retractionRecord.journal.toLowerCase().slice(0, 20)) ||
                        retractionRecord.journal.toLowerCase().includes(publication.journal.toLowerCase().slice(0, 20));
    if (journalMatch) {
      return { matched: true, confidence: 'medium', method: 'author+journal', needsReview: true };
    }
  }
  
  // Priority 5: Author name only - flag for review (40% confidence)
  if (authorNameMatches(researcherName, retractionRecord.author)) {
    // Check title similarity as additional signal
    if (publication.title && retractionRecord.title) {
      const titleSimilarity = fuzzyTitleMatch(publication.title, retractionRecord.title);
      if (titleSimilarity > 0.5) {
        return { matched: true, confidence: 'low', method: 'author+partial_title', needsReview: true };
      }
    }
  }
  
  return { matched: false, confidence: 'low', method: 'none' };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { type, value, selectedScholarId, selectedRetractionAuthor, skipRetractionCheck }: AnalyzeRequest = await req.json();
    console.log('Analyzing researcher:', { type, value, selectedScholarId, selectedRetractionAuthor, skipRetractionCheck });

    const serpApiKey = Deno.env.get('SERP_API_KEY');
    if (!serpApiKey) {
      throw new Error('SERP_API_KEY not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Extract Scholar ID from different input types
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
      throw new Error('Invalid input - could not extract Scholar ID');
    }

    // Fetch author profile from SERP API
    const authorUrl = `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${scholarId}&api_key=${serpApiKey}`;
    console.log('Fetching author profile...');
    
    const authorResponse = await fetch(authorUrl);
    if (!authorResponse.ok) {
      throw new Error(`SERP API error: ${authorResponse.statusText}`);
    }
    
    const authorData = await authorResponse.json();
    console.log('Author data received:', authorData.author?.name);

    // Fetch ALL publications with pagination
    console.log('Fetching all publications with pagination...');
    const allArticles: any[] = [];
    let start = 0;
    const pageSize = 100;
    let hasMore = true;

    while (hasMore) {
      const citationsUrl = `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${scholarId}&view_op=list_works&start=${start}&num=${pageSize}&api_key=${serpApiKey}`;
      const citationsResponse = await fetch(citationsUrl);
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

    console.log(`Total publications fetched: ${allArticles.length}`);

    // Process the data
    const name = authorData.author?.name || 'Unknown Researcher';
    const affiliation = authorData.author?.affiliations || '';
    const citations = authorData.cited_by?.table?.[0]?.citations?.all || 0;
    const hIndex = authorData.cited_by?.table?.[1]?.h_index?.all || 0;
    const articles = allArticles;
    
    // Track missing data for degraded scoring
    let missingDataPenalty = 0;
    const missingComponents: string[] = [];

    // Build collaboration network from co-authors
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

    // Extract research fields from article keywords/categories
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
    
    // Analyze publications by year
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

    // Create timeline data (last 10 years)
    const currentYear = new Date().getFullYear();
    const timeline = [];
    for (let i = 9; i >= 0; i--) {
      const year = (currentYear - i).toString();
      timeline.push({
        year,
        count: publicationsByYear[year] || 0,
      });
    }

    // Find highest and lowest cited papers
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

    // Generate citation trend for highest cited paper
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

    // Calculate citation distribution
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

    // ============================================
    // ENHANCED PUBLICATION ANOMALY DETECTION
    // ============================================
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
      // Check absolute publication rate thresholds
      if (avgPublicationsPerYear > EXTREME_RATE) {
        publicationAnomalyScore = 35;
        publicationStatus = 'danger';
        publicationAnomalyReason = `Extreme publication rate (${avgPublicationsPerYear.toFixed(1)}/year) - major red flag for potential paper mills or guest authorship`;
      } else if (avgPublicationsPerYear > SUSPICIOUS_RATE) {
        publicationAnomalyScore = 50;
        publicationStatus = 'danger';
        publicationAnomalyReason = `Suspicious publication rate (${avgPublicationsPerYear.toFixed(1)}/year) - significantly exceeds typical academic output`;
      } else if (avgPublicationsPerYear > ELEVATED_RATE) {
        publicationAnomalyScore = 65;
        publicationStatus = 'warning';
        publicationAnomalyReason = `Elevated publication rate (${avgPublicationsPerYear.toFixed(1)}/year) - warrants attention`;
      } else if (avgPublicationsPerYear > NORMAL_RATE) {
        publicationAnomalyScore = 80;
        publicationStatus = 'good';
        publicationAnomalyReason = `Above average publication rate (${avgPublicationsPerYear.toFixed(1)}/year)`;
      }
      
      // Check for publication spikes (existing logic)
      if (recentYearsPubs > avgPublicationsPerYear * 2.5) {
        publicationAnomalyScore = Math.min(publicationAnomalyScore, 55);
        publicationStatus = publicationStatus === 'danger' ? 'danger' : 'warning';
        publicationAnomalyReason = publicationAnomalyReason 
          ? `${publicationAnomalyReason}; Recent spike detected (${recentYearsPubs.toFixed(1)}/year vs ${avgPublicationsPerYear.toFixed(1)}/year average)`
          : `Recent publication spike detected (${recentYearsPubs.toFixed(1)}/year vs ${avgPublicationsPerYear.toFixed(1)}/year average)`;
      }
      
      // Check citation-to-publication ratio for high output researchers
      if (avgPublicationsPerYear > 20 && citationsPerPaper < 5) {
        publicationAnomalyScore = Math.max(30, publicationAnomalyScore - 20);
        publicationStatus = 'danger';
        publicationAnomalyReason = publicationAnomalyReason
          ? `${publicationAnomalyReason}; Low citation impact (${citationsPerPaper.toFixed(1)} citations/paper) with high output`
          : `High publication output (${avgPublicationsPerYear.toFixed(1)}/year) with low citation impact (${citationsPerPaper.toFixed(1)} citations/paper)`;
      }
    }

    // ============================================
    // MULTI-SIGNAL RETRACTION DETECTION WITH AUTHOR DISAMBIGUATION
    // ============================================
    console.log('Checking retraction database with multi-signal matching for:', name);
    
    // Fetch all retractions (we'll filter in memory for multi-signal matching)
    const { data: allRetractions, error: retractionsError } = await supabase
      .from('retractions')
      .select('*');

    if (retractionsError) {
      console.error('Error querying retractions:', retractionsError);
    }

    // Step 1: Find potential author matches in Retraction Watch
    const potentialAuthorMatches = new Map<string, {
      retractions: any[];
      matchConfidence: 'high' | 'medium' | 'low';
      matchReasons: Set<string>;
      institution?: string;
      country?: string;
    }>();

    if (allRetractions && allRetractions.length > 0 && !skipRetractionCheck) {
      console.log(`Searching for author matches in ${allRetractions.length} retraction records`);
      
      for (const retraction of allRetractions) {
        const retractionAuthor = retraction.author || '';
        
        // Check if this retraction's author matches the researcher
        if (authorNameMatches(name, retractionAuthor)) {
          const normalizedAuthorName = retractionAuthor.trim();
          
          // Determine match confidence based on additional signals
          let confidence: 'high' | 'medium' | 'low' = 'low';
          const reasons: string[] = [];
          
          // Check institution match
          if (institutionMatches(affiliation, retraction.institution)) {
            confidence = 'high';
            reasons.push('Institution matches');
          }
          
          // Check if any publication title matches
          const titleMatches = articles.some((article: any) => {
            if (article.title && retraction.title) {
              return fuzzyTitleMatch(article.title, retraction.title) > 0.7;
            }
            return false;
          });
          
          if (titleMatches) {
            confidence = 'high';
            reasons.push('Publication title matches');
          }
          
          // Check journal match
          const journalMatches = articles.some((article: any) => {
            if (article.publication && retraction.journal) {
              return article.publication.toLowerCase().includes(retraction.journal.toLowerCase().slice(0, 20)) ||
                     retraction.journal.toLowerCase().includes(article.publication.toLowerCase().slice(0, 20));
            }
            return false;
          });
          
          if (journalMatches && confidence !== 'high') {
            confidence = 'medium';
            reasons.push('Journal matches');
          }
          
          if (reasons.length === 0) {
            reasons.push('Author name matches');
          }
          
          // Group by author name
          const existing = potentialAuthorMatches.get(normalizedAuthorName);
          if (existing) {
            existing.retractions.push(retraction);
            reasons.forEach(r => existing.matchReasons.add(r));
            if (confidence === 'high') existing.matchConfidence = 'high';
            else if (confidence === 'medium' && existing.matchConfidence === 'low') existing.matchConfidence = 'medium';
          } else {
            potentialAuthorMatches.set(normalizedAuthorName, {
              retractions: [retraction],
              matchConfidence: confidence,
              matchReasons: new Set(reasons),
              institution: retraction.institution,
              country: retraction.country,
            });
          }
        }
      }
    }

    // Step 2: Check if we need disambiguation
    const authorMatchList = Array.from(potentialAuthorMatches.entries());
    const uniqueAuthors = authorMatchList.filter(([authorName, data]) => data.retractions.length > 0);
    
    // If multiple distinct authors found and no selection made yet, return candidates
    if (uniqueAuthors.length > 1 && !selectedRetractionAuthor && !skipRetractionCheck) {
      console.log(`Found ${uniqueAuthors.length} potential author matches, requesting disambiguation`);
      
      const retractionAuthorCandidates: RetractionWatchAuthor[] = uniqueAuthors.map(([authorName, data]) => ({
        authorName,
        institution: data.institution,
        country: data.country,
        retractionCount: data.retractions.length,
        matchConfidence: data.matchConfidence,
        matchReason: Array.from(data.matchReasons).join(', '),
        samplePapers: data.retractions.slice(0, 5).map((r: any) => ({
          title: r.title || 'Unknown title',
          journal: r.journal,
          year: r.retraction_date ? new Date(r.retraction_date).getFullYear() : undefined,
        })),
      }));
      
      // Sort by confidence and retraction count
      retractionAuthorCandidates.sort((a, b) => {
        const confOrder = { high: 0, medium: 1, low: 2 };
        if (confOrder[a.matchConfidence] !== confOrder[b.matchConfidence]) {
          return confOrder[a.matchConfidence] - confOrder[b.matchConfidence];
        }
        return b.retractionCount - a.retractionCount;
      });
      
      return new Response(
        JSON.stringify({
          retractionAuthorCandidates,
          researcherName: name,
          scholarId,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Step 3: Get retractions for selected/matched author
    const matchedRetractions: Array<{
      title: string;
      year: number;
      reason: string;
      link: string | null;
      retractionDate: string | null;
      matchSource: 'database' | 'keyword';
      matchMethod: string;
      matchConfidence: 'high' | 'medium' | 'low';
      needsReview: boolean;
    }> = [];

    // Filter retractions based on selected author or auto-match
    let retractionsToProcess: any[] = [];
    
    if (selectedRetractionAuthor) {
      // User selected a specific author
      const selectedData = potentialAuthorMatches.get(selectedRetractionAuthor);
      if (selectedData) {
        retractionsToProcess = selectedData.retractions;
        console.log(`Using ${retractionsToProcess.length} retractions for selected author: ${selectedRetractionAuthor}`);
      }
    } else if (uniqueAuthors.length === 1) {
      // Only one author match - use automatically
      retractionsToProcess = uniqueAuthors[0][1].retractions;
      console.log(`Auto-matched single author with ${retractionsToProcess.length} retractions`);
    } else if (uniqueAuthors.length > 0) {
      // Use highest confidence match
      const highConfidenceMatch = uniqueAuthors.find(([_, data]) => data.matchConfidence === 'high');
      if (highConfidenceMatch) {
        retractionsToProcess = highConfidenceMatch[1].retractions;
        console.log(`Auto-matched high confidence author with ${retractionsToProcess.length} retractions`);
      }
    }

    // Process matched retractions
    for (const retraction of retractionsToProcess) {
      // Check if we already have this retraction (avoid duplicates)
      const alreadyMatched = matchedRetractions.some(m => 
        m.title.toLowerCase().slice(0, 40) === (retraction.title || '').toLowerCase().slice(0, 40)
      );
      
      if (!alreadyMatched) {
        // Determine confidence based on title/DOI matching
        let matchConfidence: 'high' | 'medium' | 'low' = 'low';
        let matchMethod = 'author';
        
        // Check for DOI match
        const doiMatch = articles.some((article: any) => 
          article.doi && retraction.original_paper_doi && 
          normalizeDOI(article.doi) === normalizeDOI(retraction.original_paper_doi)
        );
        
        if (doiMatch) {
          matchConfidence = 'high';
          matchMethod = 'DOI';
        } else {
          // Check for title match
          const titleMatch = articles.some((article: any) => 
            article.title && retraction.title && 
            fuzzyTitleMatch(article.title, retraction.title) > 0.85
          );
          
          if (titleMatch) {
            matchConfidence = 'high';
            matchMethod = 'title';
          } else {
            // Check for partial title or journal match
            const partialMatch = articles.some((article: any) => 
              (article.title && retraction.title && fuzzyTitleMatch(article.title, retraction.title) > 0.5) ||
              (article.publication && retraction.journal && 
               article.publication.toLowerCase().includes(retraction.journal.toLowerCase().slice(0, 15)))
            );
            
            if (partialMatch) {
              matchConfidence = 'medium';
              matchMethod = 'author+context';
            }
          }
        }
        
        matchedRetractions.push({
          title: retraction.title || 'Unknown',
          year: retraction.retraction_date ? new Date(retraction.retraction_date).getFullYear() : 0,
          reason: retraction.reason || 'Found in Retraction Watch database',
          link: retraction.urls || null,
          retractionDate: retraction.retraction_date,
          matchSource: 'database',
          matchMethod,
          matchConfidence,
          needsReview: matchConfidence === 'low',
        });
        console.log(`Retraction added: "${retraction.title?.slice(0, 50)}..." (${matchConfidence} confidence)`);
      }
    }

    // Also check for keyword-based retractions in titles
    const retractionKeywords = ['retracted', 'retraction', 'withdrawn', 'correction'];
    const keywordRetractions = articles.filter((article: any) => {
      const title = (article.title || '').toLowerCase();
      return retractionKeywords.some(keyword => title.includes(keyword));
    }).map((article: any) => ({
      title: article.title || 'Unknown',
      year: article.year || 0,
      reason: 'Detected by keyword analysis in title',
      link: article.link,
      retractionDate: null,
      matchSource: 'keyword' as const,
      matchMethod: 'keyword',
      matchConfidence: 'medium' as const,
      needsReview: false,
    }));

    // Merge and deduplicate
    const allRetractionPapers = [...matchedRetractions];
    for (const kr of keywordRetractions) {
      const alreadyMatched = allRetractionPapers.some(m => 
        m.title.toLowerCase().slice(0, 40) === kr.title.toLowerCase().slice(0, 40)
      );
      if (!alreadyMatched) {
        allRetractionPapers.push(kr);
      }
    }

    const retractions = allRetractionPapers.length;
    const highConfidenceRetractions = allRetractionPapers.filter(r => r.matchConfidence === 'high').length;
    const needsReviewCount = allRetractionPapers.filter(r => r.needsReview).length;

    // Build retraction timeline
    const retractionTimelineMap = new Map<number, { count: number; papers: any[] }>();
    allRetractionPapers.forEach((paper) => {
      const year = paper.year || currentYear;
      const existing = retractionTimelineMap.get(year) || { count: 0, papers: [] };
      existing.count++;
      existing.papers.push({ title: paper.title, reason: paper.reason });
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
      papers: allRetractionPapers,
      timeline: retractionTimeline,
      highConfidenceCount: highConfidenceRetractions,
      needsReviewCount,
    };

    let retractionScore = 95;
    let retractionStatus: 'good' | 'warning' | 'danger' = 'good';

    if (retractions > 0) {
      // Weight by confidence level
      const weightedRetractions = highConfidenceRetractions * 1.0 + 
        (retractions - highConfidenceRetractions) * 0.6;
      retractionScore = Math.max(30, 95 - (weightedRetractions * 25));
      retractionStatus = weightedRetractions >= 3 ? 'danger' : retractions >= 1 ? 'warning' : 'good';
      missingDataPenalty += highConfidenceRetractions * 10;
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
      citationQualityScore = Math.min(95, 50 + (hIndex * 3) + (citations / 100));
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

    // Calculate weighted overall score with fixed weights:
    // Retraction: 40%, Publication behavior: 30%, Citation quality: 30%
    const criteria = [
      {
        name: 'Retraction History',
        score: retractionScore,
        status: retractionStatus,
        evidence: retractions > 0 
          ? `${retractions} retraction(s) detected (${highConfidenceRetractions} high confidence)${needsReviewCount > 0 ? ` - ${needsReviewCount} need manual review` : ''}`
          : 'No retractions found in Retraction Watch database',
        weight: 0.40,
        available: true,
      },
      {
        name: 'Publication Behavior',
        score: publicationAnomalyScore,
        status: publicationStatus,
        evidence: publicationAvailable 
          ? publicationAnomalyReason || `Average ${avgPublicationsPerYear.toFixed(1)} publications/year, recent rate: ${recentYearsPubs.toFixed(1)}/year`
          : 'No publication data available - score significantly degraded',
        weight: 0.30,
        available: publicationAvailable,
      },
      {
        name: 'Citation Quality',
        score: citationQualityScore,
        status: citationStatus,
        evidence: citationAvailable
          ? `h-index: ${hIndex}, ${citations.toLocaleString()} total citations, ${citationsPerPaper.toFixed(1)} citations/paper - ${citationStatus === 'good' ? 'strong' : citationStatus === 'warning' ? 'moderate' : 'weak'} citation impact`
          : 'Insufficient citation data - score degraded',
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
    scoringExplanation += `This score evaluates the researcher's publication integrity based on multiple weighted criteria:\n\n`;
    
    criteria.forEach(criterion => {
      scoringExplanation += `• ${criterion.name} (${(criterion.weight * 100).toFixed(0)}% weight): ${criterion.score}/100 - ${criterion.status.toUpperCase()}\n`;
      scoringExplanation += `  ${criterion.evidence}\n\n`;
    });

    if (missingDataPenalty > 0) {
      scoringExplanation += `⚠ Missing Data Penalty: -${missingDataPenalty} points\n`;
      scoringExplanation += `Components unavailable: ${missingComponents.join(', ')}\n`;
      scoringExplanation += `The score has been automatically degraded due to incomplete data availability.\n\n`;
    }

    scoringExplanation += `Publication Rate Benchmarks:\n`;
    scoringExplanation += `• Normal: ≤${NORMAL_RATE} papers/year\n`;
    scoringExplanation += `• Elevated: ${NORMAL_RATE + 1}-${ELEVATED_RATE} papers/year\n`;
    scoringExplanation += `• Suspicious: ${ELEVATED_RATE + 1}-${SUSPICIOUS_RATE} papers/year\n`;
    scoringExplanation += `• Extreme: >${EXTREME_RATE} papers/year\n\n`;

    scoringExplanation += `Score Interpretation:\n`;
    scoringExplanation += `• GREEN (75-100): Strong research integrity profile with consistent patterns\n`;
    scoringExplanation += `• YELLOW (50-74): Moderate risk - some concerns warrant attention\n`;
    scoringExplanation += `• RED (0-49): High risk - significant integrity concerns identified\n`;

    // Build evidence list
    const evidence: Array<{
      title: string;
      type: 'concern' | 'warning' | 'positive';
      description: string;
      link?: string;
    }> = [];
    
    // Publication anomaly evidence
    if (avgPublicationsPerYear > SUSPICIOUS_RATE) {
      evidence.push({
        title: 'Unusually High Publication Rate',
        type: 'concern',
        description: `${avgPublicationsPerYear.toFixed(1)} publications/year significantly exceeds typical rates (3-10/year). This may indicate guest authorship, paper mills, or predatory publishing.`,
      });
    } else if (avgPublicationsPerYear > ELEVATED_RATE) {
      evidence.push({
        title: 'Elevated Publication Rate',
        type: 'warning',
        description: `${avgPublicationsPerYear.toFixed(1)} publications/year is above typical academic output. Consider reviewing authorship patterns.`,
      });
    } else if (publicationStatus === 'warning') {
      evidence.push({
        title: 'Publication Spike Detected',
        type: 'warning',
        description: `Recent publication rate (${recentYearsPubs.toFixed(1)}/year) is significantly higher than historical average (${avgPublicationsPerYear.toFixed(1)}/year)`,
      });
    } else if (publicationStatus === 'good' && totalPublications > 0) {
      evidence.push({
        title: 'Consistent Publication Pattern',
        type: 'positive',
        description: `Publication rate of ${avgPublicationsPerYear.toFixed(1)}/year shows steady, consistent research output`,
      });
    } else if (totalPublications === 0) {
      evidence.push({
        title: 'Insufficient Publication Data',
        type: 'concern',
        description: 'Unable to assess publication patterns - no data available',
      });
    }

    // Citation quality evidence
    if (avgPublicationsPerYear > 20 && citationsPerPaper < 5) {
      evidence.push({
        title: 'Low Citation Impact with High Output',
        type: 'concern',
        description: `Publishing ${avgPublicationsPerYear.toFixed(1)} papers/year with only ${citationsPerPaper.toFixed(1)} citations/paper suggests potential quality concerns`,
      });
    } else if (citationStatus === 'good' && citations > 0) {
      evidence.push({
        title: 'Strong Citation Impact',
        type: 'positive',
        description: `h-index of ${hIndex} with ${citations.toLocaleString()} total citations (${citationsPerPaper.toFixed(1)}/paper) demonstrates significant research impact`,
      });
    } else if (citationStatus === 'warning') {
      evidence.push({
        title: 'Moderate Citation Impact',
        type: 'warning',
        description: `h-index of ${hIndex} with ${citations.toLocaleString()} citations shows room for improvement`,
      });
    } else {
      evidence.push({
        title: 'Limited Citation Data',
        type: 'concern',
        description: 'Insufficient citation metrics available for comprehensive assessment',
      });
    }

    if (highestCitedPaper && highestCitedPaper.citations > 50) {
      evidence.push({
        title: 'High-Impact Publication Identified',
        type: 'positive',
        description: `"${highestCitedPaper.title}" has ${highestCitedPaper.citations} citations`,
        link: highestCitedPaper.link,
      });
    }

    // Retraction evidence
    if (retractions > 0) {
      const confidenceBreakdown = highConfidenceRetractions > 0 
        ? ` (${highConfidenceRetractions} confirmed via DOI/title match)` 
        : '';
      evidence.push({
        title: 'Retractions Detected',
        type: 'concern',
        description: `${retractions} retracted publication(s) found${confidenceBreakdown} - indicates potential research integrity issues`,
      });
      
      if (needsReviewCount > 0) {
        evidence.push({
          title: 'Retractions Need Manual Review',
          type: 'warning',
          description: `${needsReviewCount} retraction match(es) have lower confidence and should be manually verified`,
        });
      }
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

    console.log('Analysis complete:', { name, overallScore, scoreCategory, totalPublications, retractions, avgPublicationsPerYear: avgPublicationsPerYear.toFixed(1) });

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
