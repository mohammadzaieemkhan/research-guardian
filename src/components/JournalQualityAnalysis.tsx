import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { JournalMetrics } from "@/types/researcher";
import { BookOpen } from "lucide-react";

interface JournalQualityAnalysisProps {
  journals: JournalMetrics[];
}

const TIER_BADGE: Record<string, string> = {
  Q1: "text-success border-success/40 bg-success/8",
  Q2: "text-primary border-primary/30 bg-primary/6",
  Q3: "text-warning border-warning/40 bg-warning/8",
  Q4: "text-muted-foreground border-border bg-muted/40",
  Unknown: "text-muted-foreground border-border bg-muted/40",
};

export default function JournalQualityAnalysis({ journals }: JournalQualityAnalysisProps) {
  const topJournals = [...journals]
    .sort((a, b) => b.publicationCount - a.publicationCount)
    .slice(0, 10);

  const tierDistribution = journals.reduce((acc, j) => {
    acc[j.tier] = (acc[j.tier] || 0) + j.publicationCount;
    return acc;
  }, {} as Record<string, number>);

  const tierOrder = ["Q1", "Q2", "Q3", "Q4", "Unknown"];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <BookOpen className="h-4 w-4" />
          Journal Quality Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">

        {/* Tier summary row */}
        <div className="grid grid-cols-5 gap-2">
          {tierOrder.map((tier) => (
            <div key={tier} className="text-center py-2 px-1 rounded border border-border/60 bg-muted/20">
              <div className="text-base font-bold tabular-nums text-foreground">
                {tierDistribution[tier] || 0}
              </div>
              <div className="label-caps mt-0.5">{tier}</div>
            </div>
          ))}
        </div>

        {/* Top venues table */}
        <div>
          <p className="label-caps mb-2">Top Publishing Venues</p>
          <div className="divide-y divide-border/50 max-h-[160px] overflow-y-auto pr-1">
            {topJournals.map((journal) => (
              <div
                key={journal.name}
                className="flex items-center justify-between gap-3 py-2"
              >
                <p className="text-xs text-foreground truncate flex-1">{journal.name}</p>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {journal.publicationCount}
                  </span>
                  <Badge
                    variant="outline"
                    className={`text-[10px] px-1.5 py-0.5 ${TIER_BADGE[journal.tier] || TIER_BADGE.Unknown}`}
                  >
                    {journal.tier}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
