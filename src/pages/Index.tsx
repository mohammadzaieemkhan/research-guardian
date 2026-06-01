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
import { FileDown, ArrowLeft, RefreshCw, Shield, Moon, Sun, Monitor, AlertTriangle, Database } from "lucide-react";
import { Card } from "@/components/ui/card";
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

return (
    <div className="min-h-screen bg-background relative">
      {/* Subtle Background - removed animations */}
      <div className="fixed inset-0 pointer-events-none">
        {/* Very subtle gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.02] via-transparent to-accent/[0.02]" />
      </div>

      <div className={showSearch ? "container py-8 relative z-10" : "w-full px-6 py-6 relative z-10"}>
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

              {/* Feature badges */}
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  { label: "Retraction Watch Integration" },
                  { label: "Citation Quality Analysis" },
                  { label: "Publication Pattern Detection" },
                ].map((feature) => (
                  <span
                    key={feature.label}
                    className="px-3 py-1 rounded border border-border bg-card text-xs font-medium text-muted-foreground"
                  >
                    {feature.label}
                  </span>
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
          <div className="w-full">
            {/* Top bar */}
            <div className="flex items-center justify-between mb-5">
              <Button variant="outline" size="sm" onClick={handleBackToSearch}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Search
              </Button>
              {researcherData && candidates.length === 0 && retractionMatches.length === 0 && (
                <Button variant="default" size="sm" onClick={() => handleExport(researcherData)}>
                  <FileDown className="mr-2 h-4 w-4" />
                  Export PDF
                </Button>
              )}
            </div>
            {/* Loading progress panel – visible during initial analysis */}
            {showProgressPanel && (
              <div className="mb-6">
                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-12 lg:col-span-6 flex flex-col">
                    <AnalysisProgressGraph
                      status={progressStatus}
                      researcherName={researcherData?.name || pendingResearcherName || manualAuthorName || lastInputValue}
                      summary={progressSummary}
                      className="flex-1 h-full"
                    />
                  </div>
                  <div className="col-span-12 lg:col-span-6 flex flex-col">
                    {/* Retraction Watch loading status panel */}
                    <Card className="flex-grow flex-1 relative overflow-hidden bg-gradient-to-br from-card via-card to-destructive/5 border border-border/60 shadow-xl flex flex-col justify-between p-5 min-h-[460px] h-full">
                      <div className="absolute inset-0 pointer-events-none">
                        <div 
                          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03]"
                          style={{
                            backgroundImage: `linear-gradient(hsl(var(--destructive)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--destructive)) 1px, transparent 1px)`,
                            backgroundSize: '20px 20px',
                          }}
                        />
                      </div>
                      <div className="space-y-4 relative z-10 flex-1">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-destructive/10 animate-pulse">
                            <Database className="h-5 w-5 text-destructive" />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold tracking-tight text-foreground">Retractions Verification</h3>
                            <p className="text-[10px] text-muted-foreground">GitLab Retraction Watch Database</p>
                          </div>
                        </div>

                        <div className="space-y-3 py-1">
                          <div className="p-3 rounded-lg border border-destructive/20 bg-destructive/5 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-destructive flex items-center gap-1.5">
                                <span className="flex h-2 w-2 relative">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-destructive"></span>
                                </span>
                                Retractions Loading
                              </span>
                              <span className="text-[10px] text-muted-foreground">Verification active</span>
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-relaxed">
                              Scanning local index for retraction events. Validating researcher name spellings, affiliations, and co-authors to eliminate duplicate records or homonyms.
                            </p>
                          </div>

                          <div className="space-y-2 text-xs pt-1">
                            <div className="flex items-center justify-between text-muted-foreground border-b border-border/50 pb-1.5">
                              <span>Source:</span>
                              <span className="font-medium text-foreground">GitLab (retraction-watch-data)</span>
                            </div>
                            <div className="flex items-center justify-between text-muted-foreground border-b border-border/50 pb-1.5">
                              <span>Total Index Records:</span>
                              <span className="font-medium text-foreground">67,792 publications</span>
                            </div>
                            <div className="flex items-center justify-between text-muted-foreground">
                              <span>Verification Model:</span>
                              <span className="font-medium text-foreground">High-precision Fuzzy Match</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-border/30 relative z-10 flex items-center gap-3">
                        <div className="flex gap-1.5 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-destructive animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-destructive animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-destructive animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <span className="text-[10px] text-muted-foreground truncate font-medium">
                          Cross-referencing database...
                        </span>
                      </div>
                    </Card>
                  </div>
                </div>
              </div>
            )}

            {/* Disambiguation / error states */}
            <div className="space-y-6 w-full">
              {errorMessage && !researcherData && candidates.length === 0 && retractionMatches.length === 0 && (
                <div className="flex flex-col gap-3 p-4 bg-destructive/8 rounded border border-destructive/30 max-w-md">
                  <p className="text-sm text-destructive">{errorMessage}</p>
                  <Button onClick={handleRetry} variant="outline" size="sm">
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Try Again
                  </Button>
                </div>
              )}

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
                <div className="space-y-3">
                  {/* ── POWER BI STYLE DASHBOARD ─────────────────────────────────── */}

                  {/* ROW 1 – Score header strip (full width) */}
                  <ScoreCard
                    score={researcherData.scoreCategory}
                    researcherName={researcherData.name}
                    overallScore={researcherData.overallScore}
                  />

                  {/* ROW 2 – KPI tiles: 4 equal columns */}
                  <MetricsGrid
                    totalPublications={researcherData.totalPublications}
                    totalCitations={researcherData.totalCitations}
                    hIndex={researcherData.hIndex}
                    retractions={researcherData.retractions}
                  />

                  {/* ROW 3 – Two-column analytical layout */}
                  <div className="grid grid-cols-12 gap-3">
                    {/* LEFT COLUMN: Integrity & Alerts (5/12 width) */}
                    <div className="col-span-12 lg:col-span-5 space-y-3">
                      {/* Checking Retraction Watch loading status if active */}
                      {isLoading && (
                        <div className="flex items-center gap-3 px-4 py-3 rounded border border-primary/30 bg-primary/5 shadow-sm">
                          <div className="flex gap-1 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-foreground">Checking Retraction Watch</p>
                            <p className="text-[10px] text-muted-foreground">Cross-referencing against 67,792 records…</p>
                          </div>
                        </div>
                      )}
                      
                      <RetractionAlert retractionData={researcherData.retractionData} />
                      <EvidenceList evidence={researcherData.evidence} />
                    </div>

                    {/* RIGHT COLUMN: Output & Quality Analytics (7/12 width) */}
                    <div className="col-span-12 lg:col-span-7 space-y-3">
                      {/* Nested Grid 1: Publication Timeline & Score Breakdown */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="flex flex-col">
                          <PublicationTimeline data={researcherData.publicationTimeline} />
                        </div>
                        <div className="flex flex-col">
                          <ScoreBreakdown criteria={researcherData.criteria} />
                        </div>
                      </div>

                      {/* Nested Grid 2: Research Fields & Journal Quality */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {researcherData.researchFields && researcherData.researchFields.length > 0 && (
                          <div className="flex flex-col">
                            <ResearchFieldsChart fields={researcherData.researchFields} />
                          </div>
                        )}
                        {researcherData.journalQuality && researcherData.journalQuality.length > 0 && (
                          <div className="flex flex-col">
                            <JournalQualityAnalysis journals={researcherData.journalQuality} />
                          </div>
                        )}
                      </div>

                      {/* Citation Distribution & Highest Cited paper details */}
                      <CitationAnalysis
                        distribution={researcherData.citationDistribution}
                        highestCited={researcherData.highestCitedPaper}
                        highestCitedTrend={researcherData.highestCitedTrend}
                      />

                      {/* Collaboration Network or Retraction Timeline */}
                      {researcherData.retractionData.timeline && researcherData.retractionData.timeline.length > 0 ? (
                        <RetractionTimeline timeline={researcherData.retractionData.timeline} />
                      ) : researcherData.collaborationNetwork && researcherData.collaborationNetwork.nodes.length > 0 ? (
                        <CollaborationNetwork network={researcherData.collaborationNetwork} />
                      ) : null}
                    </div>
                  </div>

                </div>
              ) : !isLoading && retractionMatches.length === 0 && candidates.length === 0 && !researcherData ? (
                <div className="text-muted-foreground text-sm">No retractions found for this researcher.</div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Index;
