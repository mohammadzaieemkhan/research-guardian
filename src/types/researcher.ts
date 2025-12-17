export interface Publication {
  title: string;
  year: number;
  citations: number;
  link?: string;
  journal?: string;
  authors?: string[];
}

export interface CitationDistribution {
  range: string;
  count: number;
}

export interface CitationTrend {
  year: string;
  citations: number;
}

export interface CollaborationNode {
  id: string;
  name: string;
  count: number;
}

export interface CollaborationLink {
  source: string;
  target: string;
  strength: number;
}

export interface CollaborationNetwork {
  nodes: CollaborationNode[];
  links: CollaborationLink[];
}

export interface JournalMetrics {
  name: string;
  publicationCount: number;
  tier: "Q1" | "Q2" | "Q3" | "Q4" | "Unknown";
}

export interface ResearchField {
  field: string;
  count: number;
  percentage: number;
}

export interface RetractionTimelineItem {
  year: number;
  count: number;
  papers: Array<{
    title: string;
    reason?: string;
  }>;
}

export interface RetractionData {
  count: number;
  papers: Array<{
    title: string;
    year: number;
    reason?: string;
    link?: string;
    retractionDate?: string;
    matchSource?: "keyword" | "database";
    matchMethod?: string;
    matchConfidence?: "high" | "medium" | "low";
    needsReview?: boolean;
  }>;
  timeline?: RetractionTimelineItem[];
  highConfidenceCount?: number;
  needsReviewCount?: number;
}

export interface ResearcherCandidate {
  scholarId: string;
  name: string;
  affiliation?: string;
  email?: string;
  interests?: string[];
  citedBy?: number;
  thumbnailUrl?: string;
}

export interface RetractionWatchAuthor {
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

export interface ResearcherData {
  name: string;
  totalPublications: number;
  totalCitations: number;
  hIndex: number;
  retractions: number;
  retractionData: RetractionData;
  publicationTimeline: Array<{ year: string; count: number }>;
  overallScore: number;
  scoreCategory: "green" | "yellow" | "red";
  criteria: Array<{
    name: string;
    score: number;
    status: "good" | "warning" | "danger";
    evidence: string;
    weight: number;
    available: boolean;
  }>;
  evidence: Array<{
    title: string;
    type: "concern" | "warning" | "positive";
    description: string;
    link?: string;
  }>;
  highestCitedPaper?: Publication;
  lowestCitedPaper?: Publication;
  citationDistribution: CitationDistribution[];
  highestCitedTrend?: CitationTrend[];
  collaborationNetwork?: CollaborationNetwork;
  journalQuality?: JournalMetrics[];
  researchFields?: ResearchField[];
  missingDataPenalty: number;
  scoringExplanation: string;
}

export interface BatchAnalysisRequest {
  researchers: Array<{
    type: string;
    value: string;
  }>;
}

export interface BatchAnalysisResult {
  researchers: ResearcherData[];
  comparison: {
    averageScore: number;
    highestScore: ResearcherData;
    lowestScore: ResearcherData;
  };
}
