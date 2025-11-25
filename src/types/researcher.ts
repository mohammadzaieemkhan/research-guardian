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
  }>;
  evidence: Array<{
    title: string;
    type: "concern" | "warning" | "positive";
    description: string;
    link?: string;
  }>;
}
