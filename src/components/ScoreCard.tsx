import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, AlertTriangle, CheckCircle, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

interface ScoreCardProps {
  score: "green" | "yellow" | "red";
  researcherName: string;
  overallScore: number;
}

export default function ScoreCard({ score, researcherName, overallScore }: ScoreCardProps) {
  const [displayScore, setDisplayScore] = useState(0);
  const [mounted, setMounted] = useState(false);

  // Animated score counting
  useEffect(() => {
    setMounted(true);
    const duration = 1500;
    const steps = 60;
    const increment = overallScore / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= overallScore) {
        setDisplayScore(overallScore);
        clearInterval(timer);
      } else {
        setDisplayScore(Math.floor(current));
      }
    }, duration / steps);
    return () => clearInterval(timer);
  }, [overallScore]);

  const getScoreConfig = () => {
    switch (score) {
      case "green":
        return {
          color: "success",
          icon: CheckCircle,
          label: "Strong Profile",
          description: "Low risk - Publications show strong integrity",
          bgClass: "score-green border-2",
          textClass: "text-success",
          glowClass: "glow-success",
          ringColor: "ring-success/50",
        };
      case "yellow":
        return {
          color: "warning",
          icon: AlertTriangle,
          label: "Moderate Risk",
          description: "Some concerns detected - Further review recommended",
          bgClass: "score-yellow border-2",
          textClass: "text-warning",
          glowClass: "glow-warning",
          ringColor: "ring-warning/50",
        };
      case "red":
        return {
          color: "danger",
          icon: AlertCircle,
          label: "Risky Profile",
          description: "High risk - Significant integrity concerns detected",
          bgClass: "score-red border-2",
          textClass: "text-danger",
          glowClass: "glow-danger",
          ringColor: "ring-danger/50",
        };
    }
  };

  const config = getScoreConfig();
  const Icon = config.icon;

  return (
    <Card className={`${config.bgClass} relative overflow-hidden transition-all duration-500 ${mounted ? 'animate-scale-in' : 'opacity-0'}`}>
      {/* Animated Background Gradient */}
      <div className="absolute inset-0 opacity-30">
        <div 
          className={`absolute inset-0 bg-gradient-to-br from-${config.color}/20 via-transparent to-${config.color}/10 animate-gradient-shift`}
          style={{ backgroundSize: '200% 200%' }}
        />
      </div>

      {/* Sparkle Effects - more visible in dark mode */}
      <div className="absolute top-4 right-4 animate-spin-slow">
        <Sparkles className={`h-6 w-6 ${config.textClass} opacity-30 dark:opacity-50`} />
      </div>
      <div className="absolute bottom-4 left-4 animate-spin-slow" style={{ animationDirection: 'reverse', animationDuration: '12s' }}>
        <Sparkles className={`h-4 w-4 ${config.textClass} opacity-20 dark:opacity-30`} />
      </div>

      <CardHeader className="relative z-10">
        <div className="flex items-start justify-between">
          <div className="space-y-1 animate-slide-right-fade">
            <CardTitle className="text-2xl md:text-3xl font-bold">{researcherName}</CardTitle>
            <p className="text-sm text-muted-foreground">Research Integrity Assessment</p>
          </div>
          <Badge 
            variant="outline" 
            className={`${config.textClass} border-current animate-scale-bounce backdrop-blur-sm bg-background/50 px-3 py-1.5`}
          >
            <Icon className="mr-1 h-4 w-4 animate-bounce-subtle" />
            {config.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="relative z-10">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1 animate-slide-right-fade stagger-2">
              <p className={`text-sm font-medium ${config.textClass}`}>{config.description}</p>
            </div>
            <div className="text-right">
              <div className={`relative ${config.glowClass} rounded-full p-4 backdrop-blur-sm`}>
                <div 
                  className={`text-5xl md:text-6xl font-bold ${config.textClass} animate-number-count`}
                  style={{ 
                    textShadow: score === 'red' 
                      ? '0 0 20px currentColor, 0 0 40px currentColor' 
                      : '0 0 10px currentColor'
                  }}
                >
                  {displayScore}
                </div>
                {/* Pulsing Ring */}
                <div className={`absolute inset-0 rounded-full border-2 ${config.textClass} border-current opacity-50 animate-ping`} style={{ animationDuration: '2s' }} />
              </div>
              <p className="text-xs text-muted-foreground mt-2">Overall Score</p>
            </div>
          </div>

          {/* Animated Score Bar */}
          <div className="relative h-3 bg-background/50 rounded-full overflow-hidden backdrop-blur-sm border border-border/50">
            <div 
              className={`h-full bg-${config.color} rounded-full transition-all duration-1000 ease-out progress-animated`}
              style={{ width: `${displayScore}%` }}
            />
            {/* Shimmer Effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
