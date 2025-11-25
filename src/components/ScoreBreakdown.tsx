import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

interface ScoreBreakdownProps {
  criteria: Array<{
    name: string;
    score: number;
    status: "good" | "warning" | "danger";
    evidence: string;
  }>;
}

export default function ScoreBreakdown({ criteria }: ScoreBreakdownProps) {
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
        return "text-success border-success";
      case "warning":
        return "text-warning border-warning";
      case "danger":
        return "text-danger border-danger";
      default:
        return "";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Score Breakdown</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {criteria.map((criterion) => (
          <div key={criterion.name} className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">{criterion.name}</h4>
              <Badge variant="outline" className={getStatusBadge(criterion.status)}>
                {criterion.score}/100
              </Badge>
            </div>
            <Progress value={criterion.score} className={getStatusColor(criterion.status)} />
            <p className="text-xs text-muted-foreground">{criterion.evidence}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
