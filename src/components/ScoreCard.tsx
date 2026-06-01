import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, AlertTriangle, CheckCircle } from "lucide-react";

interface ScoreCardProps {
  score: "green" | "yellow" | "red";
  researcherName: string;
  overallScore: number;
}

export default function ScoreCard({ score, researcherName, overallScore }: ScoreCardProps) {
  const getScoreConfig = () => {
    switch (score) {
      case "green":
        return {
          icon: CheckCircle,
          label: "Low Risk",
          description: "No significant integrity concerns detected",
          borderClass: "score-green",
          textClass: "text-success",
          barClass: "bg-success",
        };
      case "yellow":
        return {
          icon: AlertTriangle,
          label: "Moderate Risk",
          description: "Some concerns identified — further review recommended",
          borderClass: "score-yellow",
          textClass: "text-warning",
          barClass: "bg-warning",
        };
      case "red":
        return {
          icon: AlertCircle,
          label: "High Risk",
          description: "Significant integrity concerns detected",
          borderClass: "score-red",
          textClass: "text-danger",
          barClass: "bg-danger",
        };
    }
  };

  const config = getScoreConfig();
  const Icon = config.icon;

  return (
    <Card className={`${config.borderClass} bg-card`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <CardTitle className="text-xl font-semibold tracking-tight">{researcherName}</CardTitle>
            <p className="text-sm text-muted-foreground">Research Integrity Assessment</p>
          </div>
          <Badge
            variant="outline"
            className={`${config.textClass} border-current shrink-0 font-medium`}
          >
            <Icon className="mr-1.5 h-3.5 w-3.5" />
            {config.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <div className="space-y-3">
          <div className="flex items-end justify-between">
            <p className="text-sm text-muted-foreground max-w-xs">{config.description}</p>
            <div className="text-right shrink-0 ml-4">
              <span className={`text-5xl font-bold tabular-nums ${config.textClass}`}>
                {overallScore}
              </span>
              <span className="text-lg text-muted-foreground font-normal">/100</span>
              <p className="label-caps mt-0.5">Integrity Score</p>
            </div>
          </div>

          {/* Score progress bar – clean, no shimmer */}
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full ${config.barClass} rounded-full transition-all duration-700 ease-out`}
              style={{ width: `${overallScore}%` }}
            />
          </div>

          {/* Threshold markers */}
          <div className="relative flex justify-between text-[10px] text-muted-foreground/70 px-0.5">
            <span>0</span>
            <span className="absolute left-1/2 -translate-x-1/2">50</span>
            <span className="absolute left-3/4 -translate-x-1/2">75</span>
            <span>100</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
