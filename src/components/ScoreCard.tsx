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
          color: "success",
          icon: CheckCircle,
          label: "Strong Profile",
          description: "Low risk - Publications show strong integrity",
          bgClass: "bg-success/10 border-success/20",
          textClass: "text-success",
        };
      case "yellow":
        return {
          color: "warning",
          icon: AlertTriangle,
          label: "Moderate Risk",
          description: "Some concerns detected - Further review recommended",
          bgClass: "bg-warning/10 border-warning/20",
          textClass: "text-warning",
        };
      case "red":
        return {
          color: "danger",
          icon: AlertCircle,
          label: "Risky Profile",
          description: "High risk - Significant integrity concerns detected",
          bgClass: "bg-danger/10 border-danger/20",
          textClass: "text-danger",
        };
    }
  };

  const config = getScoreConfig();
  const Icon = config.icon;

  return (
    <Card className={`${config.bgClass} border-2`}>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-2xl">{researcherName}</CardTitle>
            <p className="text-sm text-muted-foreground">Research Integrity Assessment</p>
          </div>
          <Badge variant="outline" className={`${config.textClass} border-current`}>
            <Icon className="mr-1 h-4 w-4" />
            {config.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className={`text-sm font-medium ${config.textClass}`}>{config.description}</p>
            </div>
            <div className="text-right">
              <div className={`text-4xl font-bold ${config.textClass}`}>{overallScore}</div>
              <p className="text-xs text-muted-foreground">Overall Score</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
