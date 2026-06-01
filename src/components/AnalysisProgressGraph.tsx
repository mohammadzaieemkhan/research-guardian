import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Loader2, CheckCircle, AlertTriangle, Search, Database, LineChart, BookOpen, ZoomIn, Calculator, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

type ProgressStatus = "idle" | "disambiguation" | "retraction_disambig" | "analyzing" | "complete" | "error";

interface AnalysisProgressGraphProps {
  status: ProgressStatus;
  researcherName?: string;
  summary?: {
    publications?: number;
    citations?: number;
    hIndex?: number;
    retractions?: number;
  };
  className?: string;
}

const steps: Array<{ key: string; label: string; icon: React.ElementType; description: string }> = [
  { key: "connect", label: "Connecting to Scholar", icon: Search, description: "Establishing connection..." },
  { key: "fetch", label: "Fetching publications", icon: BookOpen, description: "Gathering research data..." },
  { key: "retraction", label: "Loading retraction database", icon: Database, description: "Checking integrity records..." },
  { key: "cross", label: "Cross-referencing records", icon: ZoomIn, description: "Analyzing patterns..." },
  { key: "score", label: "Calculating integrity score", icon: Calculator, description: "Computing final results..." },
];

const statusToIndex = (status: ProgressStatus) => {
  switch (status) {
    case "idle":
      return 0;
    case "disambiguation":
      return 1;
    case "retraction_disambig":
      return 2;
    case "analyzing":
      return 3;
    case "complete":
      return 4;
    case "error":
      return 3;
    default:
      return 0;
  }
};

export default function AnalysisProgressGraph({ status, researcherName, summary, className }: AnalysisProgressGraphProps) {
  const activeIndex = statusToIndex(status);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Card className={cn(`
      sticky top-6 
      relative overflow-hidden
      bg-gradient-to-br from-card via-card to-primary/5
      border-border/50 backdrop-blur-sm
      shadow-2xl
      ${mounted ? 'animate-slide-left-fade' : 'opacity-0'}
    `, className)}>
      {/* Animated Background */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Grid Pattern */}
        <div 
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)`,
            backgroundSize: '20px 20px',
          }}
        />
        {/* Floating Orbs - more visible in dark mode */}
        <div className="absolute top-10 right-10 w-20 h-20 rounded-full bg-primary/5 dark:bg-primary/10 blur-xl animate-float" />
        <div className="absolute bottom-10 left-10 w-16 h-16 rounded-full bg-accent/5 dark:bg-accent/10 blur-xl animate-float-reverse" />
      </div>

      <CardHeader className="relative z-10">
        <CardTitle className="flex items-center gap-3">
          <div className="relative">
            <div className="p-2 rounded-lg bg-primary/10 animate-bounce-subtle">
              <LineChart className="h-5 w-5 text-primary" />
            </div>
            {status === "analyzing" && (
              <div className="absolute inset-0 rounded-lg bg-primary/20 animate-ping" />
            )}
          </div>
          <span className="text-gradient">Evidence Board</span>
          <Sparkles className="h-4 w-4 text-accent animate-spin-slow" />
        </CardTitle>
        <CardDescription className="flex items-center gap-2">
          {researcherName ? (
            <>
              <span className="animate-pulse">📍</span>
              <span>Tracking <strong className="text-primary">{researcherName}</strong></span>
            </>
          ) : (
            "Pin a researcher to begin"
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 relative z-10">
        {/* Progress Steps */}
        <div className="space-y-4 relative">
          {/* Connecting Line */}
          <div className="absolute left-[18px] top-6 bottom-6 w-0.5 bg-border/30 rounded-full overflow-hidden">
            <div 
              className="w-full bg-gradient-to-b from-primary via-accent to-primary transition-all duration-500 ease-out"
              style={{ height: `${(activeIndex / (steps.length - 1)) * 100}%` }}
            />
          </div>

          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isDone = idx < activeIndex && status !== "error";
            const isCurrent = idx === activeIndex && status !== "complete" && status !== "error";
            const isError = status === "error" && idx === activeIndex;
            const isPending = idx > activeIndex;

            return (
              <div 
                key={step.key} 
                className={`
                  relative pl-12 transition-all duration-500
                  ${mounted ? 'animate-slide-right-fade' : 'opacity-0'}
                `}
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                {/* Step Indicator */}
                <div
                  className={cn(
                    "absolute left-2 top-3 h-5 w-5 rounded-full transition-all duration-500 flex items-center justify-center",
                    isCurrent && "bg-primary ring-4 ring-primary/30 scale-125",
                    isDone && "bg-success ring-2 ring-success/30",
                    isPending && "bg-muted/50 ring-2 ring-border/30",
                    isError && "bg-danger ring-4 ring-danger/30"
                  )}
                >
                  {isDone && <CheckCircle className="h-3 w-3 text-success-foreground" />}
                  {isCurrent && <div className="h-2 w-2 rounded-full bg-primary-foreground animate-pulse" />}
                  {isError && <AlertTriangle className="h-3 w-3 text-danger-foreground" />}
                </div>

                {/* Step Card */}
                <div
                  className={cn(
                    "p-4 rounded-xl backdrop-blur-sm border transition-all duration-500 group",
                    isDone && "bg-success/5 border-success/30 shadow-[0_0_15px_rgba(34,197,94,0.1)]",
                    isCurrent && "bg-primary/10 border-primary/30 shadow-[0_0_20px_rgba(168,85,247,0.2)] scale-[1.02]",
                    isPending && "bg-muted/5 border-border/30 opacity-60",
                    isError && "bg-danger/10 border-danger/30 shadow-[0_0_20px_rgba(239,68,68,0.2)]"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "p-2 rounded-lg transition-all duration-300",
                        isDone && "bg-success/20",
                        isCurrent && "bg-primary/20",
                        isPending && "bg-muted/20",
                        isError && "bg-danger/20"
                      )}>
                        <Icon className={cn(
                          "h-4 w-4 transition-all",
                          isCurrent && "animate-pulse",
                          isDone && "text-success",
                          isCurrent && "text-primary",
                          isPending && "text-muted-foreground",
                          isError && "text-danger"
                        )} />
                      </div>
                      <div>
                        <div className="text-sm font-semibold tracking-tight">{step.label}</div>
                        {isCurrent && (
                          <p className="text-xs text-muted-foreground mt-0.5 animate-pulse">
                            {step.description}
                          </p>
                        )}
                      </div>
                    </div>
                    {isCurrent && (
                      <Badge variant="secondary" className="bg-primary/20 text-primary animate-pulse">
                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                        Active
                      </Badge>
                    )}
                    {isDone && (
                      <CheckCircle className="h-5 w-5 text-success animate-scale-bounce" />
                    )}
                  </div>

                  {isError && (
                    <p className="text-xs text-danger mt-2 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      Analysis failed. Adjust input and retry.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Stats */}
        {summary && (summary.publications || summary.citations || summary.hIndex !== undefined || summary.retractions !== undefined) && (
          <div className="pt-4 border-t border-border/30">
            <p className="text-xs text-muted-foreground mb-3">Quick Stats</p>
            <div className="grid grid-cols-2 gap-2">
              {summary.publications !== undefined && (
                <Badge variant="secondary" className="justify-between bg-primary/10 hover:bg-primary/20 transition-colors animate-slide-up-fade stagger-1">
                  <span className="text-muted-foreground">Publications</span>
                  <span className="font-bold text-primary">{summary.publications}</span>
                </Badge>
              )}
              {summary.citations !== undefined && (
                <Badge variant="secondary" className="justify-between bg-accent/10 hover:bg-accent/20 transition-colors animate-slide-up-fade stagger-2">
                  <span className="text-muted-foreground">Citations</span>
                  <span className="font-bold text-accent">{summary.citations}</span>
                </Badge>
              )}
              {summary.hIndex !== undefined && (
                <Badge variant="secondary" className="justify-between bg-success/10 hover:bg-success/20 transition-colors animate-slide-up-fade stagger-3">
                  <span className="text-muted-foreground">h-Index</span>
                  <span className="font-bold text-success">{summary.hIndex}</span>
                </Badge>
              )}
              {summary.retractions !== undefined && (
                <Badge 
                  variant="secondary" 
                  className={cn(
                    "justify-between transition-colors animate-slide-up-fade stagger-4",
                    summary.retractions > 0 
                      ? "bg-danger/10 hover:bg-danger/20" 
                      : "bg-muted/10 hover:bg-muted/20"
                  )}
                >
                  <span className="text-muted-foreground">Retractions</span>
                  <span className={cn(
                    "font-bold",
                    summary.retractions > 0 ? "text-danger" : "text-muted-foreground"
                  )}>
                    {summary.retractions}
                  </span>
                </Badge>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
