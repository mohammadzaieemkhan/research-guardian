export interface Publication {
  title: string;
  year: number;
  citations: number;
  link?: string;
}

export interface CitationDistribution {
  range: string;
  count: number;
}

export interface ResearcherData {
  name: string;
  totalPublications: number;
  totalCitations: number;
  hIndex: number;
  retractions: number;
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
  missingDataPenalty: number;
  scoringExplanation: string;
}
