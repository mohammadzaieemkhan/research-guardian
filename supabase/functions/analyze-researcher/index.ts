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
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { type, value, selectedScholarId }: AnalyzeRequest = await req.json();
    console.log('Analyzing researcher:', { type, value, selectedScholarId });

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

      // Check if there are more pages
      if (articles.length < pageSize) {
        hasMore = false;
      } else {
        start += pageSize;
        // Safety limit to prevent infinite loops
        if (start > 2000) {
          console.log('Reached max pagination limit');
          hasMore = false;
        }
      }
    }

    console.log(`Total publications fetched: ${allArticles.length}`);

    // Process the data
    const name = authorData.author?.name || 'Unknown Researcher';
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

    // Calculate publication anomaly score
    const avgPublicationsPerYear = totalPublications > 0 ? totalPublications / 10 : 0;
    const recentYearsPubs = timeline.slice(-3).reduce((sum, y) => sum + y.count, 0) / 3;
    
    let publicationAnomalyScore = 85;
    let publicationStatus = 'good';
    let publicationAvailable = true;
    
    if (totalPublications === 0) {
      publicationAnomalyScore = 40;
      publicationStatus = 'danger';
      publicationAvailable = false;
    } else if (recentYearsPubs > avgPublicationsPerYear * 2.5) {
      publicationAnomalyScore = 55;
      publicationStatus = 'warning';
    }

    // Check retraction database for this researcher
    console.log('Checking retraction database for:', name, 'Scholar ID:', scholarId);
    
    // First, check by Google Scholar ID (most accurate)
    let scholarIdRetractions: any[] = [];
    if (scholarId) {
      const { data: scholarIdMatches, error: scholarIdError } = await supabase
        .from('retractions')
        .select('*')
        .eq('google_scholar_id', scholarId);
      
      if (!scholarIdError && scholarIdMatches) {
        scholarIdRetractions = scholarIdMatches;
        console.log(`Found ${scholarIdRetractions.length} retractions by Scholar ID`);
      }
    }
    
    // Search by author name in the retractions table
    const authorNameParts = name.toLowerCase().split(' ');
    const { data: dbRetractions, error: retractionsError } = await supabase
      .from('retractions')
      .select('*')
      .or(authorNameParts.map((part: string) => `author.ilike.%${part}%`).join(','));

    if (retractionsError) {
      console.error('Error querying retractions:', retractionsError);
    }

    // Also check each publication title
    const articleTitles = articles.map((a: any) => a.title?.toLowerCase()).filter(Boolean);
    const { data: titleMatchRetractions, error: titleError } = await supabase
      .from('retractions')
      .select('*');

    let dbRetractedPapers: any[] = [];
    
    // Combine Scholar ID matches first (highest priority)
    dbRetractedPapers = [...scholarIdRetractions];
    
    if (titleMatchRetractions && !titleError) {
      const titleMatches = titleMatchRetractions.filter((r: any) => {
        if (!r.title) return false;
        // Skip if already matched by Scholar ID
        if (scholarIdRetractions.some(sr => sr.id === r.id)) return false;
        const retractionTitle = r.title.toLowerCase();
        return articleTitles.some((title: string) => 
          title.includes(retractionTitle.slice(0, 50)) || 
          retractionTitle.includes(title.slice(0, 50))
        );
      });
      dbRetractedPapers.push(...titleMatches);
    }

    // Combine with keyword-based detection
    const retractionKeywords = ['retracted', 'retraction', 'withdrawn', 'correction'];
    const keywordRetractions = articles.filter((article: any) => {
      const title = (article.title || '').toLowerCase();
      return retractionKeywords.some(keyword => title.includes(keyword));
    });

    // Merge detected retractions
    const allRetractionPapers = [
      ...dbRetractedPapers.map((r: any) => ({
        title: r.title || 'Unknown',
        year: r.retraction_date ? new Date(r.retraction_date).getFullYear() : 0,
        reason: r.reason || 'Found in Retraction Watch database',
        link: null,
        retractionDate: r.retraction_date,
        matchSource: 'database' as const,
      })),
      ...keywordRetractions.map((article: any) => ({
        title: article.title || 'Unknown',
        year: article.year || 0,
        reason: 'Detected by keyword analysis',
        link: article.link,
        matchSource: 'keyword' as const,
      })),
    ];

    // Deduplicate by title similarity
    const uniqueRetractions = allRetractionPapers.filter((paper, index, self) =>
      index === self.findIndex((p) => 
        p.title.toLowerCase().slice(0, 40) === paper.title.toLowerCase().slice(0, 40)
      )
    );

    const retractions = uniqueRetractions.length;

    // Build retraction timeline
    const retractionTimelineMap = new Map<number, { count: number; papers: any[] }>();
    uniqueRetractions.forEach((paper) => {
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
      papers: uniqueRetractions,
      timeline: retractionTimeline,
    };

    let retractionScore = 95;
    let retractionStatus: 'good' | 'warning' | 'danger' = 'good';

    if (retractions > 0) {
      retractionScore = Math.max(30, 95 - (retractions * 25));
      retractionStatus = retractions >= 3 ? 'danger' : 'warning';
      missingDataPenalty += retractions * 10;
    }

    // Citation quality score
    let citationQualityScore = 50;
    let citationStatus = 'warning';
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

    // Calculate weighted overall score
    const criteria = [
      {
        name: 'Publication Number Anomaly',
        score: publicationAnomalyScore,
        status: publicationStatus,
        evidence: publicationAvailable 
          ? `Average ${avgPublicationsPerYear.toFixed(1)} publications/year, recent rate: ${recentYearsPubs.toFixed(1)}/year`
          : 'No publication data available - score significantly degraded',
        weight: 0.35,
        available: publicationAvailable,
      },
      {
        name: 'Retraction History',
        score: retractionScore,
        status: retractionStatus,
        evidence: retractions > 0 
          ? `${retractions} retraction(s) detected - serious integrity concern`
          : 'No retractions found in available data',
        weight: 0.30,
        available: true,
      },
      {
        name: 'Citation Quality',
        score: citationQualityScore,
        status: citationStatus,
        evidence: citationAvailable
          ? `h-index: ${hIndex}, ${citations.toLocaleString()} total citations - ${citationStatus === 'good' ? 'strong' : citationStatus === 'warning' ? 'moderate' : 'weak'} citation impact`
          : 'Insufficient citation data - score degraded',
        weight: 0.35,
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

    scoringExplanation += `Score Interpretation:\n`;
    scoringExplanation += `• GREEN (75-100): Strong research integrity profile with consistent patterns\n`;
    scoringExplanation += `• YELLOW (50-74): Moderate risk - some concerns warrant attention\n`;
    scoringExplanation += `• RED (0-49): High risk - significant integrity concerns identified\n`;

    // Build evidence list
    const evidence = [];
    
    if (publicationStatus === 'warning') {
      evidence.push({
        title: 'Publication Spike Detected',
        type: 'warning',
        description: `Recent publication rate (${recentYearsPubs.toFixed(1)}/year) is significantly higher than historical average (${avgPublicationsPerYear.toFixed(1)}/year)`,
      });
    } else if (publicationStatus === 'good') {
      evidence.push({
        title: 'Consistent Publication Pattern',
        type: 'positive',
        description: 'Publication rate shows steady, consistent growth over time',
      });
    } else {
      evidence.push({
        title: 'Insufficient Publication Data',
        type: 'concern',
        description: 'Unable to assess publication patterns - no data available',
      });
    }

    if (citationStatus === 'good' && citations > 0) {
      evidence.push({
        title: 'Strong Citation Impact',
        type: 'positive',
        description: `h-index of ${hIndex} with ${citations.toLocaleString()} total citations demonstrates significant research impact`,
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

    if (retractions > 0) {
      evidence.push({
        title: 'Retractions Detected',
        type: 'concern',
        description: `${retractions} retracted publication(s) found - indicates potential research integrity issues`,
      });
    } else {
      evidence.push({
        title: 'No Retractions Found',
        type: 'positive',
        description: 'No retracted publications detected in available data',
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

    console.log('Analysis complete:', { name, overallScore, scoreCategory, totalPublications, retractions });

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
