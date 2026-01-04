import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { User, BookOpen, Database, Search, CheckCircle } from "lucide-react";

interface AnalysisProgressProps {
  isLoading: boolean;
}

const steps = [
  { id: 1, label: "Connecting to Scholar", icon: User, duration: 1500 },
  { id: 2, label: "Fetching publications", icon: BookOpen, duration: 2500 },
  { id: 3, label: "Loading retraction database", icon: Database, duration: 2000 },
  { id: 4, label: "Cross-referencing records", icon: Search, duration: 3000 },
  { id: 5, label: "Calculating integrity score", icon: CheckCircle, duration: 1000 },
];

export default function AnalysisProgress({ isLoading }: AnalysisProgressProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      setCurrentStep(0);
      setProgress(0);
      return;
    }

    let stepIndex = 0;
    let totalElapsed = 0;
    const totalDuration = steps.reduce((sum, s) => sum + s.duration, 0);

    const interval = setInterval(() => {
      totalElapsed += 100;
      
      // Calculate which step we're on
      let elapsed = 0;
      for (let i = 0; i < steps.length; i++) {
        elapsed += steps[i].duration;
        if (totalElapsed < elapsed) {
          stepIndex = i;
          break;
        }
        if (i === steps.length - 1) {
          stepIndex = steps.length - 1;
        }
      }
      
      setCurrentStep(stepIndex);
      setProgress(Math.min(95, (totalElapsed / totalDuration) * 100));
    }, 100);

    return () => clearInterval(interval);
  }, [isLoading]);

  if (!isLoading) return null;

  return (
    <Card className="w-full max-w-2xl border-primary/20 bg-gradient-to-br from-background to-muted/30">
      <CardContent className="pt-6">
        <div className="space-y-6">
          {/* Progress bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>Analyzing researcher profile...</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          {/* Steps visualization */}
          <div className="relative">
            {/* Connection line */}
            <div className="absolute left-5 top-6 bottom-6 w-0.5 bg-muted" />
            
            <div className="space-y-4">
              {steps.map((step, index) => {
                const Icon = step.icon;
                const isActive = index === currentStep;
                const isComplete = index < currentStep;
                
                return (
                  <div 
                    key={step.id}
                    className={`flex items-center gap-4 transition-all duration-300 ${
                      isActive ? 'scale-105' : isComplete ? 'opacity-60' : 'opacity-40'
                    }`}
                  >
                    <div 
                      className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-300 ${
                        isActive 
                          ? 'border-primary bg-primary text-primary-foreground animate-pulse' 
                          : isComplete 
                            ? 'border-primary/50 bg-primary/20 text-primary'
                            : 'border-muted bg-background text-muted-foreground'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className={`font-medium ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {step.label}
                      </p>
                      {isActive && (
                        <p className="text-sm text-muted-foreground animate-pulse">
                          Processing...
                        </p>
                      )}
                      {isComplete && (
                        <p className="text-sm text-primary">
                          Complete
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
