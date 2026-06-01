import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import { BarChart3, TrendingUp, AlertTriangle, CheckCircle } from "lucide-react";

interface ScoreBreakdownProps {
  criteria: Array<{
    name: string;
    score: number;
    status: "good" | "warning" | "danger";
    evidence: string;
    weight: number;
    available: boolean;
  }>;
}

export default function ScoreBreakdown({ criteria }: ScoreBreakdownProps) {
  const [mounted, setMounted] = useState(false);
  const [animatedScores, setAnimatedScores] = useState<number[]>([]);

  useEffect(() => {
    setMounted(true);
    // Initialize with zeros
    setAnimatedScores(criteria.map(() => 0));
    
    // Animate each score sequentially
    const timeouts: NodeJS.Timeout[] = [];
    criteria.forEach((criterion, index) => {
      const timeout = setTimeout(() => {
        setAnimatedScores(prev => {
          const newScores = [...prev];
          newScores[index] = criterion.score;
          return newScores;
        });
      }, 200 + index * 150);
      timeouts.push(timeout);
    });

    return () => timeouts.forEach(t => clearTimeout(t));
  }, [criteria]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "good":
        return "bg-success";
      case "warning":
        return "bg-warning";
      case "danger":
        return "bg-danger";
      default:
        return "bg-muted";
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "good":
        return "text-success border-success bg-success/10";
      case "warning":
        return "text-warning border-warning bg-warning/10";
      case "danger":
        return "text-danger border-danger bg-danger/10";
      default:
        return "";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "good":
        return CheckCircle;
      case "warning":
        return AlertTriangle;
      case "danger":
        return AlertTriangle;
      default:
        return TrendingUp;
    }
  };

  const getStatusGlow = (status: string) => {
    switch (status) {
      case "good":
        return "shadow-[0_0_15px_rgba(34,197,94,0.3)]";
      case "warning":
        return "shadow-[0_0_15px_rgba(234,179,8,0.3)]";
      case "danger":
        return "shadow-[0_0_15px_rgba(239,68,68,0.4)]";
      default:
        return "";
    }
  };

  return (
    <Card className={`
      relative overflow-hidden
      bg-card/80 backdrop-blur-sm
      border-border/50
      ${mounted ? 'animate-slide-up-fade' : 'opacity-0'}
    `}>
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5 pointer-events-none">
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, hsl(var(--primary)) 1px, transparent 0)`,
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      <CardHeader className="relative z-10">
        <CardTitle className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-primary/10 animate-bounce-subtle">
            <BarChart3 className="h-5 w-5 text-primary" />
          </div>
          <span className="text-gradient">Score Breakdown</span>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-6 relative z-10">
        {criteria.map((criterion, index) => {
          const StatusIcon = getStatusIcon(criterion.status);
          const animatedScore = animatedScores[index] ?? 0;
          
          return (
            <div 
              key={criterion.name} 
              className={`
                space-y-3 p-4 rounded-lg 
                bg-background/30 backdrop-blur-sm
                border border-border/30
                transition-all duration-500 ease-out
                hover:border-border/60 hover:bg-background/50
                card-hover-glow group
                ${mounted ? 'animate-slide-right-fade' : 'opacity-0'}
              `}
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`
                    p-1.5 rounded-md transition-all duration-300
                    ${getStatusColor(criterion.status)}/10
                    group-hover:scale-110
                  `}>
                    <StatusIcon className={`h-4 w-4 text-${criterion.status === 'good' ? 'success' : criterion.status === 'warning' ? 'warning' : 'danger'}`} />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold group-hover:text-foreground transition-colors">
                      {criterion.name}
                    </h4>
                    <span className="text-xs text-muted-foreground">
                      Weight: {(criterion.weight * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
                <Badge 
                  variant="outline" 
                  className={`
                    ${getStatusBadge(criterion.status)} 
                    ${getStatusGlow(criterion.status)}
                    transition-all duration-300
                    font-bold
                  `}
                >
                  {animatedScore}/100
                </Badge>
              </div>

              {/* Animated Progress Bar */}
              <div className="relative h-3 bg-background/50 rounded-full overflow-hidden border border-border/30">
                <div 
                  className={`
                    h-full rounded-full 
                    ${getStatusColor(criterion.status)}
                    transition-all duration-1000 ease-out
                    progress-animated
                  `}
                  style={{ 
                    width: `${animatedScore}%`,
                    transitionDelay: `${index * 0.1}s`,
                  }}
                />
                {/* Shimmer Effect */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />
                
                {/* Score Markers */}
                <div className="absolute inset-y-0 left-1/4 w-px bg-border/30" />
                <div className="absolute inset-y-0 left-1/2 w-px bg-border/30" />
                <div className="absolute inset-y-0 left-3/4 w-px bg-border/30" />
              </div>

              {/* Evidence Text */}
              <p className="text-xs text-muted-foreground leading-relaxed pl-1">
                {criterion.evidence}
              </p>

              {/* Unavailable Warning */}
              {!criterion.available && (
                <div className="flex items-center gap-2 text-xs text-danger font-medium animate-pulse">
                  <AlertTriangle className="h-3 w-3" />
                  <span>Data unavailable - score degraded</span>
                </div>
              )}
            </div>
          );
        })}

        {/* Overall Summary Bar */}
        <div className="pt-4 border-t border-border/30">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Weighted Average</span>
            <span className="font-bold text-primary">
              {Math.round(
                criteria.reduce((acc, c) => acc + c.score * c.weight, 0) /
                criteria.reduce((acc, c) => acc + c.weight, 0)
              )}
              /100
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
