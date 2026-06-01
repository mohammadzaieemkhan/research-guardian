import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart3, CheckCircle, AlertTriangle } from "lucide-react";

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

const STATUS_CONFIG = {
  good: {
    barClass: "bg-success",
    textClass: "text-success",
    badgeClass: "text-success border-success/40 bg-success/8",
    Icon: CheckCircle,
  },
  warning: {
    barClass: "bg-warning",
    textClass: "text-warning",
    badgeClass: "text-warning border-warning/40 bg-warning/8",
    Icon: AlertTriangle,
  },
  danger: {
    barClass: "bg-danger",
    textClass: "text-danger",
    badgeClass: "text-danger border-danger/40 bg-danger/8",
    Icon: AlertTriangle,
  },
};

export default function ScoreBreakdown({ criteria }: ScoreBreakdownProps) {
  const weightedAvg = Math.round(
    criteria.reduce((acc, c) => acc + c.score * c.weight, 0) /
    criteria.reduce((acc, c) => acc + c.weight, 0)
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
          Score Breakdown
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {criteria.map((criterion) => {
          const cfg = STATUS_CONFIG[criterion.status];
          const StatusIcon = cfg.Icon;

          return (
            <div key={criterion.name} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <StatusIcon className={`h-3.5 w-3.5 shrink-0 ${cfg.textClass}`} />
                  <span className="text-sm font-medium truncate">{criterion.name}</span>
                  <span className="label-caps shrink-0">
                    {(criterion.weight * 100).toFixed(0)}% weight
                  </span>
                </div>
                <Badge
                  variant="outline"
                  className={`shrink-0 font-semibold tabular-nums text-xs ${cfg.badgeClass}`}
                >
                  {criterion.score}/100
                </Badge>
              </div>

              {/* Progress bar – clean, no shimmer */}
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full ${cfg.barClass} rounded-full transition-all duration-500 ease-out`}
                  style={{ width: `${criterion.score}%` }}
                />
              </div>

              <p className="text-xs text-muted-foreground leading-snug pl-5">
                {criterion.evidence}
              </p>

              {!criterion.available && (
                <p className="text-xs text-danger pl-5">
                  ⚠ Insufficient data — score penalised
                </p>
              )}
            </div>
          );
        })}

        <div className="pt-3 border-t border-border flex items-center justify-between">
          <span className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">
            Weighted Average
          </span>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {weightedAvg}/100
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
