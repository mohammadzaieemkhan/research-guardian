import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { JournalMetrics } from "@/types/researcher";
import { BookOpen } from "lucide-react";

interface JournalQualityAnalysisProps {
  journals: JournalMetrics[];
}

const tierColors = {
  Q1: "bg-success/10 text-success border-success/20",
  Q2: "bg-primary/10 text-primary border-primary/20",
  Q3: "bg-warning/10 text-warning border-warning/20",
  Q4: "bg-muted text-muted-foreground border-border",
  Unknown: "bg-muted text-muted-foreground border-border",
};

export default function JournalQualityAnalysis({ journals }: JournalQualityAnalysisProps) {
  const topJournals = [...journals].sort((a, b) => b.publicationCount - a.publicationCount).slice(0, 8);
  
  const tierDistribution = journals.reduce((acc, journal) => {
    acc[journal.tier] = (acc[journal.tier] || 0) + journal.publicationCount;
    return acc;
  }, {} as Record<string, number>);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-5 w-5" />
          Journal Quality Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {Object.entries(tierDistribution).map(([tier, count]) => (
            <div key={tier} className="text-center p-3 rounded-lg bg-muted/50">
              <div className="text-2xl font-bold">{count}</div>
              <div className="text-xs text-muted-foreground mt-1">{tier} Journals</div>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Top Publishing Venues</h4>
          {topJournals.map((journal) => (
            <div
              key={journal.name}
              className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <div className="flex-1 min-w-0 mr-3">
                <p className="font-medium text-sm truncate">{journal.name}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="text-sm text-muted-foreground">
                  {journal.publicationCount} {journal.publicationCount === 1 ? 'paper' : 'papers'}
                </span>
                <Badge variant="outline" className={tierColors[journal.tier]}>
                  {journal.tier}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
