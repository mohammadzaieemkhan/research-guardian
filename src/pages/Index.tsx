import { useState } from "react";
import ResearcherInput from "@/components/ResearcherInput";
import ResearcherDisambiguation from "@/components/ResearcherDisambiguation";
import RetractionMatchDisambiguation from "@/components/RetractionMatchDisambiguation";
import AnalysisProgress from "@/components/AnalysisProgress";
import ScoreCard from "@/components/ScoreCard";
import MetricsGrid from "@/components/MetricsGrid";
import PublicationTimeline from "@/components/PublicationTimeline";
import ScoreBreakdown from "@/components/ScoreBreakdown";
import EvidenceList from "@/components/EvidenceList";
import CitationAnalysis from "@/components/CitationAnalysis";
import CollaborationNetwork from "@/components/CollaborationNetwork";
import JournalQualityAnalysis from "@/components/JournalQualityAnalysis";
import ResearchFieldsChart from "@/components/ResearchFieldsChart";
import RetractionAlert from "@/components/RetractionAlert";
import RetractionTimeline from "@/components/RetractionTimeline";
import BatchAnalysisInput from "@/components/BatchAnalysisInput";
import { ResearcherData, ResearcherCandidate } from "@/types/researcher";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FileDown, ArrowLeft, RefreshCw } from "lucide-react";
import { generatePDFReport } from "@/lib/pdfExport";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
    urls?: string;
  };
  confidence: number;
  matchReason: string;
  matchMethod: string;
}

const Index = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [isBatchLoading, setIsBatchLoading] = useState(false);
  const [researcherData, setResearcherData] = useState<ResearcherData | null>(null);
  const [batchResults, setBatchResults] = useState<ResearcherData[]>([]);
  const [candidates, setCandidates] = useState<ResearcherCandidate[]>([]);
  const [retractionMatches, setRetractionMatches] = useState<RetractionMatch[]>([]);
  const [pendingScholarId, setPendingScholarId] = useState<string>('');
  const [pendingResearcherName, setPendingResearcherName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleAnalyze = async (
    type: string, 
    value: string, 
    selectedScholarId?: string,
    confirmedRetractions?: string[],
    skipRetractionCheck?: boolean
  ) => {
    setIsLoading(true);
    setCandidates([]);
    setErrorMessage(null);
    
    try {
      const { data, error } = await supabase.functions.invoke("analyze-researcher", {
        body: { type, value, selectedScholarId, confirmedRetractions, skipRetractionCheck },
      });

      if (error) throw error;

      // Check for error response
      if (data?.error) {
        setErrorMessage(data.message || 'Analysis failed');
        toast.error(data.message || 'Analysis failed');
        return;
      }

      // Check if Scholar disambiguation is needed
      if (data.candidates && Array.isArray(data.candidates) && data.candidates.length > 1) {
        setCandidates(data.candidates);
        toast.info("Multiple researchers found. Please select the correct one.");
      }
      // Check if Retraction disambiguation is needed
      else if (data.needsDisambiguation && data.retractionMatches) {
        setRetractionMatches(data.retractionMatches);
        setPendingScholarId(data.scholarId || selectedScholarId || value);
        setPendingResearcherName(data.researcherName || '');
        toast.info("Multiple possible retractions found. Please confirm which belong to this researcher.");
      } else {
        setResearcherData(data);
        setBatchResults([]);
        setRetractionMatches([]);
        setPendingScholarId('');
        setPendingResearcherName('');
        toast.success("Analysis complete!");
      }
    } catch (error) {
      console.error("Analysis error:", error);
      const message = error instanceof Error ? error.message : "Failed to analyze researcher";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectCandidate = async (scholarId: string) => {
    setCandidates([]);
    await handleAnalyze("scholar_id", scholarId, scholarId);
  };

  const handleConfirmRetractions = async (selectedIds: string[]) => {
    setRetractionMatches([]);
    await handleAnalyze("scholar_id", pendingScholarId, pendingScholarId, selectedIds);
  };

  const handleNoneMatch = async () => {
    setRetractionMatches([]);
    await handleAnalyze("scholar_id", pendingScholarId, pendingScholarId, []);
  };

  const handleSkipRetractionCheck = async () => {
    setRetractionMatches([]);
    await handleAnalyze("scholar_id", pendingScholarId, pendingScholarId, undefined, true);
  };

  const handleBatchAnalyze = async (researchers: Array<{ type: string; value: string }>) => {
    setIsBatchLoading(true);
    setBatchResults([]);
    setResearcherData(null);

    try {
      const results: ResearcherData[] = [];
      
      for (const researcher of researchers) {
        try {
          const { data, error } = await supabase.functions.invoke("analyze-researcher", {
            body: { type: researcher.type, value: researcher.value, skipRetractionCheck: true },
          });

          if (!error && data && !data.candidates && !data.error) {
            results.push(data);
          }
        } catch (error) {
          console.error("Error analyzing:", researcher.value, error);
        }
      }

      setBatchResults(results);
      toast.success(`Analyzed ${results.length} of ${researchers.length} researchers`);
    } catch (error) {
      console.error("Batch analysis error:", error);
      toast.error("Failed to complete batch analysis");
    } finally {
      setIsBatchLoading(false);
    }
  };

  const handleExport = (data: ResearcherData | null) => {
    if (!data) return;
    try {
      generatePDFReport(data);
      toast.success("PDF report generated!");
    } catch (error) {
      console.error("PDF generation error:", error);
      toast.error("Failed to generate PDF report");
    }
  };

  const handleRetry = () => {
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8 space-y-8">
        <div className="flex flex-col items-center justify-center space-y-4">
          <h1 className="text-4xl font-bold tracking-tight text-center">
            Research Integrity Evaluation System
          </h1>
          <p className="text-muted-foreground text-center max-w-2xl">
            Comprehensive analysis of researcher profiles to identify publication patterns,
            retractions, citation quality, and collaboration networks
          </p>
        </div>

        {/* Error State with Retry */}
        {errorMessage && !researcherData && candidates.length === 0 && retractionMatches.length === 0 && (
          <div className="flex flex-col items-center gap-4 p-6 bg-destructive/10 rounded-lg max-w-md mx-auto">
            <p className="text-destructive text-center">{errorMessage}</p>
            <Button onClick={handleRetry} variant="outline">
              <RefreshCw className="mr-2 h-4 w-4" />
              Try Again
            </Button>
          </div>
        )}

        {/* Scholar Disambiguation UI */}
        {candidates.length > 0 && (
          <div className="flex justify-center">
            <ResearcherDisambiguation
              candidates={candidates}
              onSelect={handleSelectCandidate}
              onCancel={() => setCandidates([])}
              isLoading={isLoading}
            />
          </div>
        )}

        {/* Retraction Match Disambiguation UI */}
        {retractionMatches.length > 0 && (
          <div className="flex justify-center">
            <RetractionMatchDisambiguation
              matches={retractionMatches}
              researcherName={pendingResearcherName}
              onConfirm={handleConfirmRetractions}
              onNoneMatch={handleNoneMatch}
              onSkip={handleSkipRetractionCheck}
              isLoading={isLoading}
            />
          </div>
        )}

        {!researcherData && batchResults.length === 0 && candidates.length === 0 && retractionMatches.length === 0 && !errorMessage ? (
          <div className="space-y-6">
            <div className="flex justify-center">
              {isLoading ? (
                <AnalysisProgress isLoading={isLoading} />
              ) : (
                <Tabs defaultValue="single" className="w-full max-w-2xl">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="single">Single Analysis</TabsTrigger>
                    <TabsTrigger value="batch">Batch Analysis</TabsTrigger>
                  </TabsList>
                  <TabsContent value="single">
                    <ResearcherInput onSubmit={handleAnalyze} isLoading={isLoading} />
                  </TabsContent>
                  <TabsContent value="batch">
                    <BatchAnalysisInput onSubmit={handleBatchAnalyze} isLoading={isBatchLoading} />
                  </TabsContent>
                </Tabs>
              )}
            </div>
          </div>
        ) : batchResults.length > 0 ? (
          <>
            <div className="flex justify-between items-center">
              <Button variant="outline" onClick={() => setBatchResults([])}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                New Analysis
              </Button>
            </div>

            <div className="space-y-6">
              {batchResults.map((data, index) => (
                <div key={index} className="p-6 rounded-lg border border-border bg-card space-y-6">
                  <div className="flex justify-between items-center">
                    <h2 className="text-2xl font-bold">Researcher {index + 1}</h2>
                    <Button variant="default" onClick={() => handleExport(data)} size="sm">
                      <FileDown className="mr-2 h-4 w-4" />
                      Export PDF
                    </Button>
                  </div>

                  <ScoreCard
                    score={data.scoreCategory}
                    researcherName={data.name}
                    overallScore={data.overallScore}
                  />

                  <MetricsGrid
                    totalPublications={data.totalPublications}
                    totalCitations={data.totalCitations}
                    hIndex={data.hIndex}
                    retractions={data.retractions}
                  />

                  <div className="grid gap-6 md:grid-cols-2">
                    <ScoreBreakdown criteria={data.criteria} />
                    {data.researchFields && data.researchFields.length > 0 && (
                      <ResearchFieldsChart fields={data.researchFields} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : researcherData && candidates.length === 0 && retractionMatches.length === 0 ? (
          <>
            <div className="flex justify-between items-center">
              <Button variant="outline" onClick={() => setResearcherData(null)}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                New Analysis
              </Button>
              <Button variant="default" onClick={() => handleExport(researcherData)}>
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

            <RetractionAlert retractionData={researcherData.retractionData} />

            {researcherData.retractionData.timeline && researcherData.retractionData.timeline.length > 0 && (
              <RetractionTimeline timeline={researcherData.retractionData.timeline} />
            )}

            <div className="grid gap-6 md:grid-cols-2">
              <PublicationTimeline data={researcherData.publicationTimeline} />
              <ScoreBreakdown criteria={researcherData.criteria} />
            </div>

            {researcherData.researchFields && researcherData.researchFields.length > 0 && (
              <ResearchFieldsChart fields={researcherData.researchFields} />
            )}

            {researcherData.collaborationNetwork && researcherData.collaborationNetwork.nodes.length > 0 && (
              <CollaborationNetwork network={researcherData.collaborationNetwork} />
            )}

            {researcherData.journalQuality && researcherData.journalQuality.length > 0 && (
              <JournalQualityAnalysis journals={researcherData.journalQuality} />
            )}

            <CitationAnalysis
              distribution={researcherData.citationDistribution}
              highestCited={researcherData.highestCitedPaper}
              highestCitedTrend={researcherData.highestCitedTrend}
            />

            <EvidenceList evidence={researcherData.evidence} />
          </>
        ) : null}
      </div>
    </div>
  );
};

export default Index;
