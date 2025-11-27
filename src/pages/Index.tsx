import { useState } from "react";
import ResearcherInput from "@/components/ResearcherInput";
import ScoreCard from "@/components/ScoreCard";
import MetricsGrid from "@/components/MetricsGrid";
import PublicationTimeline from "@/components/PublicationTimeline";
import ScoreBreakdown from "@/components/ScoreBreakdown";
import EvidenceList from "@/components/EvidenceList";
import CitationAnalysis from "@/components/CitationAnalysis";
import { ResearcherData } from "@/types/researcher";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FileDown } from "lucide-react";
import { generatePDFReport } from "@/lib/pdfExport";

const Index = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [researcherData, setResearcherData] = useState<ResearcherData | null>(null);

  const handleAnalyze = async (type: string, value: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("analyze-researcher", {
        body: { type, value },
      });

      if (error) throw error;

      setResearcherData(data);
      toast.success("Analysis complete!");
    } catch (error) {
      console.error("Analysis error:", error);
      toast.error("Failed to analyze researcher. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = () => {
    if (!researcherData) return;
    try {
      generatePDFReport(researcherData);
      toast.success("PDF report generated successfully!");
    } catch (error) {
      console.error("PDF generation error:", error);
      toast.error("Failed to generate PDF report");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8 space-y-8">
        <div className="flex flex-col items-center justify-center space-y-4">
          <h1 className="text-4xl font-bold tracking-tight text-center">
            Research Integrity Checker
          </h1>
          <p className="text-muted-foreground text-center max-w-2xl">
            Comprehensive analysis of researcher profiles to identify publication patterns,
            retractions, and citation quality
          </p>
        </div>

        {!researcherData ? (
          <div className="flex justify-center">
            <ResearcherInput onSubmit={handleAnalyze} isLoading={isLoading} />
          </div>
        ) : (
          <>
            <div className="flex justify-between items-center">
              <Button variant="outline" onClick={() => setResearcherData(null)}>
                New Analysis
              </Button>
              <Button variant="default" onClick={handleExport}>
                <FileDown className="mr-2 h-4 w-4" />
                Export PDF
              </Button>
            </div>

            <ScoreCard
              score={researcherData.scoreCategory}
              researcherName={researcherData.name}
              overallScore={researcherData.overallScore}
            />

            <MetricsGrid
              totalPublications={researcherData.totalPublications}
              totalCitations={researcherData.totalCitations}
              hIndex={researcherData.hIndex}
              retractions={researcherData.retractions}
            />

            <div className="grid gap-6 md:grid-cols-2">
              <PublicationTimeline data={researcherData.publicationTimeline} />
              <ScoreBreakdown criteria={researcherData.criteria} />
            </div>

            <CitationAnalysis
              distribution={researcherData.citationDistribution}
              highestCited={researcherData.highestCitedPaper}
              lowestCited={researcherData.lowestCitedPaper}
            />

            <EvidenceList evidence={researcherData.evidence} />
          </>
        )}
      </div>
    </div>
  );
};

export default Index;
