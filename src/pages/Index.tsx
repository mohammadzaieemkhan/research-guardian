import { useState, useEffect } from "react";
import ResearcherInput from "@/components/ResearcherInput";
import ResearcherDisambiguation from "@/components/ResearcherDisambiguation";
import RetractionMatchDisambiguation from "@/components/RetractionMatchDisambiguation";
import AnalysisProgressGraph from "@/components/AnalysisProgressGraph";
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
import BatchComparison from "@/components/BatchComparison";
import { ResearcherData, ResearcherCandidate } from "@/types/researcher";
import { supabase } from "@/integrations/supabase/client";
import DatabaseSyncButton from "@/components/DatabaseSyncButton";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FileDown, ArrowLeft, RefreshCw, Sparkles, Shield, Moon, Sun, Monitor, AlertTriangle } from "lucide-react";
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

// Floating particle component
const FloatingParticle = ({ delay, duration, size, left, top }: {
  delay: number;
  duration: number;
  size: number;
  left: string;
  top: string;
}) => (
  <div
    className="absolute rounded-full bg-gradient-to-br from-primary/10 to-accent/10 dark:from-primary/30 dark:to-accent/30 blur-sm"
    style={{
      width: size,
      height: size,
      left,
      top,
      animation: `float ${duration}s ease-in-out infinite`,
      animationDelay: `${delay}s`,
    }}
  />
);

// Meteor component
const Meteor = ({ delay, left }: { delay: number; left: string }) => (
  <div
    className="absolute h-0.5 w-0.5 rounded-full bg-primary/50 dark:bg-primary shadow-[0_0_0_1px_#ffffff10] rotate-[215deg]"
    style={{
      top: 0,
      left,
      animation: `meteor 5s linear infinite`,
      animationDelay: `${delay}s`,
    }}
  >
    <div
      className="absolute top-1/2 -translate-y-1/2 w-[50px] h-[1px] bg-gradient-to-r from-primary/50 dark:from-primary to-transparent"
    />
  </div>
);

const Index = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [isBatchLoading, setIsBatchLoading] = useState(false);
  const [researcherData, setResearcherData] = useState<ResearcherData | null>(null);
  const [batchResults, setBatchResults] = useState<ResearcherData[]>([]);
  const [candidates, setCandidates] = useState<ResearcherCandidate[]>([]);
  const [retractionMatches, setRetractionMatches] = useState<RetractionMatch[]>([]);
  const [pendingScholarId, setPendingScholarId] = useState<string>('');
  const [pendingResearcherName, setPendingResearcherName] = useState<string>('');
  const [lastInputType, setLastInputType] = useState<string>('url');
  const [lastInputValue, setLastInputValue] = useState<string>('');
  const [lastScholarId, setLastScholarId] = useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showSearch, setShowSearch] = useState<boolean>(true);
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');

  // Batch retraction disambiguation state
  const [batchPendingResearchers, setBatchPendingResearchers] = useState<Array<{
    researcher: { type: string; value: string };
    scholarId: string;
    name: string;
    matches: RetractionMatch[];
  }>>([]);
  const [batchCurrentIndex, setBatchCurrentIndex] = useState<number>(0);
  const [batchConfirmedResults, setBatchConfirmedResults] = useState<ResearcherData[]>([]);
  const [isBatchDisambiguating, setIsBatchDisambiguating] = useState(false);

  // Apply theme to document
  const applyTheme = (newTheme: 'light' | 'dark' | 'system') => {
    const root = document.documentElement;

    // Remove both classes first
    root.classList.remove('light', 'dark');

    if (newTheme === 'system') {
      const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.add(systemPrefersDark ? 'dark' : 'light');
    } else {
      root.classList.add(newTheme);
    }
  };

  useEffect(() => {
    setMounted(true);

    // Initialize theme from localStorage or default to system
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | 'system' | null;
    const initialTheme = savedTheme || 'system';
    setTheme(initialTheme);
    applyTheme(initialTheme);

    // Listen for system preference changes
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      const currentTheme = localStorage.getItem('theme') as 'light' | 'dark' | 'system' | null;
      if (currentTheme === 'system' || !currentTheme) {
        const root = document.documentElement;
        root.classList.remove('light', 'dark');
        root.classList.add(e.matches ? 'dark' : 'light');
      }
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);

    return () => {
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
    };
  }, []);

  const cycleTheme = () => {
    const themes: ('light' | 'dark' | 'system')[] = ['light', 'dark', 'system'];
    const currentIndex = themes.indexOf(theme);
    const nextTheme = themes[(currentIndex + 1) % themes.length];
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
    applyTheme(nextTheme);
  };

  const getThemeIcon = () => {
    if (theme === 'light') return <Sun className="w-5 h-5" />;
    if (theme === 'dark') return <Moon className="w-5 h-5" />;
    return <Monitor className="w-5 h-5" />;
  };

  const getThemeLabel = () => {
    if (theme === 'light') return 'Light';
    if (theme === 'dark') return 'Dark';
    return 'System';
  };

  const manualAuthorName = researcherData?.name || pendingResearcherName || '';

  const progressStatus = (() => {
    if (showSearch) return "idle" as const;
    if (errorMessage) return "error" as const;
    if (retractionMatches.length > 0) return "retraction_disambig" as const;
    if (candidates.length > 0) return "disambiguation" as const;
    if (isLoading) return "analyzing" as const;
    if (researcherData) return "complete" as const;
    return "idle" as const;
  })();

  const progressSummary = researcherData
    ? {
      publications: researcherData.totalPublications,
      citations: researcherData.totalCitations,
      hIndex: researcherData.hIndex,
      retractions: researcherData.retractions,
    }
    : undefined;

  const handleAnalyze = async (
    type: string,
    value: string,
    selectedScholarId?: string,
    confirmedRetractions?: string[],
    skipRetractionCheck?: boolean
  ) => {
    setLastInputType(type);
    setLastInputValue(value);
    // Hide landing UI once analysis begins so disambiguation/results render
    setShowSearch(false);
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
        setLastScholarId(data.scholarId || selectedScholarId || value);
        setShowSearch(false);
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
    await handleAnalyze("scholar_id", pendingScholarId, pendingScholarId, [], true);
  };

  const handleSkipRetractionCheck = async () => {
    setRetractionMatches([]);
    await handleAnalyze("scholar_id", pendingScholarId, pendingScholarId, undefined, true);
  };

  const handleBatchAnalyze = async (researchers: Array<{ type: string; value: string }>) => {
    setShowSearch(false);
    setIsBatchLoading(true);
    setBatchResults([]);
    setResearcherData(null);
    setErrorMessage(null);
    setBatchConfirmedResults([]);
    setBatchPendingResearchers([]);
    setBatchCurrentIndex(0);

    try {
      const pendingDisambiguation: Array<{
        researcher: { type: string; value: string };
        scholarId: string;
        name: string;
        matches: RetractionMatch[];
      }> = [];
      const directResults: ResearcherData[] = [];

      for (const researcher of researchers) {
        try {
          // First call WITHOUT skipRetractionCheck to get retraction matches
          const { data, error } = await supabase.functions.invoke("analyze-researcher", {
            body: { type: researcher.type, value: researcher.value },
          });

          if (error || data?.error) {
            console.error("Error analyzing:", researcher.value, error || data?.error);
            continue;
          }

          // If needs disambiguation, queue it
          if (data.needsDisambiguation && data.retractionMatches && data.retractionMatches.length > 0) {
            pendingDisambiguation.push({
              researcher,
              scholarId: data.scholarId || researcher.value,
              name: data.researcherName || researcher.value,
              matches: data.retractionMatches,
            });
          }
          // If has scholar disambiguation needed, skip for now (simplified)
          else if (data.candidates && data.candidates.length > 1) {
            console.log("Skipping researcher with multiple scholar candidates:", researcher.value);
          }
          // Otherwise, add to direct results
          else if (data && !data.candidates) {
            directResults.push(data);
          }
        } catch (error) {
          console.error("Error analyzing:", researcher.value, error);
        }
      }

      // If we have researchers needing disambiguation, start the process
      if (pendingDisambiguation.length > 0) {
        setBatchConfirmedResults(directResults);
        setBatchPendingResearchers(pendingDisambiguation);
        setBatchCurrentIndex(0);
        setIsBatchDisambiguating(true);
        setIsBatchLoading(false);
        toast.info(`${pendingDisambiguation.length} researcher(s) need retraction verification`);
      } else {
        // No disambiguation needed, show results directly
        setBatchResults(directResults);
        setIsBatchLoading(false);
        if (directResults.length > 0) {
          toast.success(`Analyzed ${directResults.length} of ${researchers.length} researchers`);
        } else {
          setErrorMessage("No researchers could be analyzed. Please check the inputs and try again.");
          toast.error("No researchers could be analyzed");
        }
      }
    } catch (error) {
      console.error("Batch analysis error:", error);
      setErrorMessage("Failed to complete batch analysis");
      toast.error("Failed to complete batch analysis");
      setIsBatchLoading(false);
    }
  };

  // Handle batch retraction confirmation for current researcher
  const handleBatchRetractionConfirm = async (selectedIds: string[]) => {
    if (batchCurrentIndex >= batchPendingResearchers.length) return;

    const current = batchPendingResearchers[batchCurrentIndex];
    setIsLoading(true);

    let newResult: ResearcherData | null = null;

    try {
      const { data, error } = await supabase.functions.invoke("analyze-researcher", {
        body: {
          type: "scholar_id",
          value: current.scholarId,
          selectedScholarId: current.scholarId,
          confirmedRetractions: selectedIds,
        },
      });

      if (!error && data && !data.error && !data.candidates && !data.needsDisambiguation) {
        newResult = data;
      }
    } catch (error) {
      console.error("Error confirming retractions:", error);
    }

    // Move to next researcher or finish
    const nextIndex = batchCurrentIndex + 1;
    const isLastResearcher = nextIndex >= batchPendingResearchers.length;

    if (isLastResearcher) {
      // All done - include the new result in final results
      const finalResults = newResult
        ? [...batchConfirmedResults, newResult]
        : batchConfirmedResults;

      setIsBatchDisambiguating(false);
      setBatchResults(finalResults);
      setBatchConfirmedResults([]);
      setBatchPendingResearchers([]);
      toast.success(`Batch analysis complete! Analyzed ${finalResults.length} researcher(s)`);
    } else {
      // Save result and move to next
      if (newResult) {
        setBatchConfirmedResults(prev => [...prev, newResult!]);
      }
      setBatchCurrentIndex(nextIndex);
    }
    setIsLoading(false);
  };

  const handleBatchNoneMatch = async () => {
    if (batchCurrentIndex >= batchPendingResearchers.length) return;

    const current = batchPendingResearchers[batchCurrentIndex];
    setIsLoading(true);

    let newResult: ResearcherData | null = null;

    try {
      const { data, error } = await supabase.functions.invoke("analyze-researcher", {
        body: {
          type: "scholar_id",
          value: current.scholarId,
          selectedScholarId: current.scholarId,
          confirmedRetractions: [],
          skipRetractionCheck: true,
        },
      });

      if (!error && data && !data.error && !data.candidates && !data.needsDisambiguation) {
        newResult = data;
      }
    } catch (error) {
      console.error("Error:", error);
    }

    // Move to next or finish
    const nextIndex = batchCurrentIndex + 1;
    const isLastResearcher = nextIndex >= batchPendingResearchers.length;

    if (isLastResearcher) {
      const finalResults = newResult
        ? [...batchConfirmedResults, newResult]
        : batchConfirmedResults;

      setIsBatchDisambiguating(false);
      setBatchResults(finalResults);
      setBatchConfirmedResults([]);
      setBatchPendingResearchers([]);
      toast.success(`Batch analysis complete! Analyzed ${finalResults.length} researcher(s)`);
    } else {
      if (newResult) {
        setBatchConfirmedResults(prev => [...prev, newResult!]);
      }
      setBatchCurrentIndex(nextIndex);
    }
    setIsLoading(false);
  };

  const handleBatchSkip = () => {
    // Move to next without adding to results
    const nextIndex = batchCurrentIndex + 1;
    const isLastResearcher = nextIndex >= batchPendingResearchers.length;

    if (isLastResearcher) {
      setIsBatchDisambiguating(false);
      setBatchResults(batchConfirmedResults);
      setBatchConfirmedResults([]);
      setBatchPendingResearchers([]);
      toast.success(`Batch analysis complete! Analyzed ${batchConfirmedResults.length} researcher(s)`);
    } else {
      setBatchCurrentIndex(nextIndex);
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

  const handleBatchExport = async () => {
    if (batchResults.length === 0) return;

    toast.info(`Generating ${batchResults.length} PDF reports...`);

    for (let i = 0; i < batchResults.length; i++) {
      try {
        generatePDFReport(batchResults[i]);
        // Small delay between exports to prevent issues
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        console.error("PDF generation error for:", batchResults[i].name, error);
      }
    }

    toast.success(`Generated ${batchResults.length} PDF reports!`);
  };

  const handleRetry = () => {
    setErrorMessage(null);
  };

  const handleBackToSearch = () => {
    setShowSearch(true);
    setResearcherData(null);
    setBatchResults([]);
    setRetractionMatches([]);
    setCandidates([]);
    setErrorMessage(null);
    setPendingScholarId('');
    setPendingResearcherName('');
    setIsLoading(false);
  };

  const showProgressPanel = !researcherData && batchResults.length === 0;

  // Generate floating particles
  const particles = Array.from({ length: 15 }, (_, i) => ({
    delay: Math.random() * 5,
    duration: 5 + Math.random() * 5,
    size: 4 + Math.random() * 8,
    left: `${Math.random() * 100}%`,
    top: `${Math.random() * 100}%`,
  }));

  // Generate meteors
  const meteors = Array.from({ length: 8 }, (_, i) => ({
    delay: i * 0.6,
    left: `${10 + Math.random() * 80}%`,
  }));

  return (
    <div className="min-h-screen bg-background relative">
      {/* Subtle Background - removed animations */}
      <div className="fixed inset-0 pointer-events-none">
        {/* Very subtle gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.02] via-transparent to-accent/[0.02]" />
      </div>

      <div className="container py-8 relative z-10">
        {/* Theme Toggle - Fixed Position */}
        <div className="fixed top-4 right-4 z-50">
          <Button
            variant="outline"
            size="sm"
            onClick={cycleTheme}
            className="flex items-center gap-2 bg-card/80 backdrop-blur-sm border-border hover:bg-card shadow-lg"
            title={`Current: ${getThemeLabel()}. Click to change.`}
          >
            {getThemeIcon()}
            <span className="hidden sm:inline text-sm font-medium">{getThemeLabel()}</span>
          </Button>
        </div>

        {showSearch ? (
          <div className={`space-y-8 ${mounted ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}>
            {/* Hero Section - Clean and Professional */}
            <div className="flex flex-col items-center justify-center space-y-6 text-center pt-8">
              {/* Simple Icon */}
              <div className="p-4 rounded-full border border-border bg-card shadow-sm">
                <Shield className="w-10 h-10 text-primary" />
              </div>

              {/* Title - Static, no animations */}
              <div className="space-y-2">
                <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
                  Research Integrity
                  <br />
                  Evaluation System
                </h1>
              </div>

              <p className="text-muted-foreground text-center max-w-2xl text-base leading-relaxed">
                Comprehensive analysis of researcher profiles to identify publication patterns,
                retractions, citation quality, and collaboration networks
              </p>

              {/* Feature Pills - Static */}
              <div className="flex flex-wrap justify-center gap-3">
                {[
                  { icon: Shield, label: "Retraction Detection" },
                  { icon: Sparkles, label: "Citation Quality" },
                ].map((feature) => (
                  <div
                    key={feature.label}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-border bg-card text-sm"
                  >
                    <feature.icon className="w-4 h-4 text-primary" />
                    <span className="font-medium text-foreground">{feature.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Input Section - Clean */}
            <div className="flex justify-center">
              <Tabs defaultValue="single" className="w-full max-w-2xl">
                <TabsList className="grid w-full grid-cols-3 bg-card border border-border">
                  <TabsTrigger value="single" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                    Single Analysis
                  </TabsTrigger>
                  <TabsTrigger value="batch" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                    Batch Analysis
                  </TabsTrigger>
                  <TabsTrigger value="sync" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                    Sync Database
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="single">
                  <ResearcherInput onSubmit={handleAnalyze} isLoading={isLoading} />
                </TabsContent>
                <TabsContent value="batch">
                  <BatchAnalysisInput onSubmit={handleBatchAnalyze} isLoading={isBatchLoading} />
                </TabsContent>
                <TabsContent value="sync">
                  <div className="flex justify-center mt-2">
                    <DatabaseSyncButton />
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        ) : (
          <div className={`w-full ${mounted ? 'opacity-100' : 'opacity-0'} transition-opacity duration-200`}>
            <div className="mb-4">
              <Button
                variant="outline"
                onClick={handleBackToSearch}
                className="group border-border bg-card"
              >
                <ArrowLeft className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1" />
                Back to Search
              </Button>
            </div>
            <div
              className={
                showProgressPanel
                  ? "grid lg:grid-cols-[3fr_2fr] gap-6 items-start"
                  : "w-full max-w-6xl mx-auto space-y-6"
              }
            >
              <div className="space-y-6 w-full">
                {errorMessage && !researcherData && candidates.length === 0 && retractionMatches.length === 0 && (
                  <div className="flex flex-col items-center gap-4 p-6 bg-destructive/10 rounded-lg max-w-md border border-destructive/30">
                    <p className="text-destructive text-center">{errorMessage}</p>
                    <Button onClick={handleRetry} variant="outline" className="hover-lift">
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Try Again
                    </Button>
                  </div>
                )}

                {candidates.length > 0 && (
                  <div className="flex justify-center animate-scale-in">
                    <ResearcherDisambiguation
                      candidates={candidates}
                      onSelect={handleSelectCandidate}
                      onCancel={() => setCandidates([])}
                      isLoading={isLoading}
                    />
                  </div>
                )}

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

                {/* Batch Retraction Disambiguation */}
                {isBatchDisambiguating && batchPendingResearchers.length > 0 && batchCurrentIndex < batchPendingResearchers.length && (
                  <div className="space-y-4">
                    {/* Progress Header */}
                    <div className="flex items-center justify-between p-4 bg-card border border-border rounded-lg">
                      <div>
                        <h2 className="text-lg font-semibold">Retraction Verification</h2>
                        <p className="text-sm text-muted-foreground">
                          Researcher {batchCurrentIndex + 1} of {batchPendingResearchers.length}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary transition-all duration-300"
                            style={{ width: `${((batchCurrentIndex + 1) / batchPendingResearchers.length) * 100}%` }}
                          />
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {Math.round(((batchCurrentIndex + 1) / batchPendingResearchers.length) * 100)}%
                        </span>
                      </div>
                    </div>

                    {/* Current Researcher Disambiguation */}
                    <div className="flex justify-center">
                      <RetractionMatchDisambiguation
                        matches={batchPendingResearchers[batchCurrentIndex].matches}
                        researcherName={batchPendingResearchers[batchCurrentIndex].name}
                        onConfirm={handleBatchRetractionConfirm}
                        onNoneMatch={handleBatchNoneMatch}
                        onSkip={handleBatchSkip}
                        isLoading={isLoading}
                      />
                    </div>
                  </div>
                )}

                {batchResults.length > 0 ? (
                  <>
                    {/* Comparative Analysis Section */}
                    {batchResults.length >= 2 && (
                      <div className="mb-8">
                        <BatchComparison researchers={batchResults} />
                      </div>
                    )}

                    {/* Individual Researcher Details */}
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-xl font-bold text-foreground">
                        Individual Researcher Reports
                      </h2>
                      <Button onClick={handleBatchExport} variant="default" size="sm">
                        <FileDown className="mr-2 h-4 w-4" />
                        Export All Reports ({batchResults.length})
                      </Button>
                    </div>
                    <div className="space-y-8">
                      {batchResults.map((data, index) => (
                        <div
                          key={index}
                          className="p-6 rounded-xl border border-border bg-card space-y-6"
                        >
                          {/* Header with Researcher Name */}
                          <div className="flex justify-between items-center border-b border-border pb-4">
                            <div>
                              <h2 className="text-xl font-bold text-foreground">{data.name}</h2>
                              <p className="text-sm text-muted-foreground">Researcher {index + 1} of {batchResults.length}</p>
                            </div>
                            <Button variant="outline" onClick={() => handleExport(data)} size="sm">
                              <FileDown className="mr-2 h-4 w-4" />
                              Export PDF
                            </Button>
                          </div>

                          {/* Score Card */}
                          <ScoreCard
                            score={data.scoreCategory}
                            researcherName={data.name}
                            overallScore={data.overallScore}
                          />

                          {/* Retraction Alert - NEW */}
                          {data.retractionData && (
                            <div className="space-y-2">
                              <h3 className="text-lg font-semibold flex items-center gap-2">
                                <AlertTriangle className="h-5 w-5 text-warning" />
                                Retractions for "{data.name}"
                              </h3>
                              <RetractionAlert retractionData={data.retractionData} />
                            </div>
                          )}

                          {/* Metrics */}
                          <MetricsGrid
                            totalPublications={data.totalPublications}
                            totalCitations={data.totalCitations}
                            hIndex={data.hIndex}
                            retractions={data.retractions}
                          />

                          {/* Charts */}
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
                    <div className="flex justify-end items-center animate-slide-left-fade">
                      <Button
                        variant="default"
                        onClick={() => handleExport(researcherData)}
                        className="hover-lift glow group"
                      >
                        <FileDown className="mr-2 h-4 w-4 transition-transform group-hover:scale-110" />
                        Export PDF
                      </Button>
                    </div>

                    <div className="space-y-6 p-6 rounded-2xl border border-border/60 bg-card/80 backdrop-blur-sm shadow-2xl animate-slide-up-fade">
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
                    </div>
                  </>
                ) : !isLoading && retractionMatches.length === 0 && candidates.length === 0 && !researcherData ? (
                  <div className="text-muted-foreground text-sm">No retractions found for this researcher.</div>
                ) : null}
              </div>

              {showProgressPanel && (
                <div className="self-start w-full animate-slide-left-fade">
                  <AnalysisProgressGraph
                    status={progressStatus}
                    researcherName={researcherData?.name || pendingResearcherName || manualAuthorName || lastInputValue}
                    summary={progressSummary}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Index;
