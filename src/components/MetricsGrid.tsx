import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Quote, Ban, TrendingUp } from "lucide-react";

interface MetricsGridProps {
  totalPublications: number;
  totalCitations: number;
  hIndex: number;
  retractions: number;
}

export default function MetricsGrid({
  totalPublications,
  totalCitations,
  hIndex,
  retractions,
}: MetricsGridProps) {
  const metrics = [
    {
      title: "Total Publications",
      value: totalPublications,
      icon: FileText,
      iconClass: "text-primary",
      valueClass: "text-foreground",
    },
    {
      title: "Total Citations",
      value: totalCitations,
      icon: Quote,
      iconClass: "text-accent",
      valueClass: "text-foreground",
    },
    {
      title: "h-index",
      value: hIndex,
      icon: TrendingUp,
      iconClass: "text-success",
      valueClass: "text-foreground",
    },
    {
      title: "Retractions",
      value: retractions,
      icon: Ban,
      iconClass: retractions > 0 ? "text-danger" : "text-muted-foreground",
      valueClass: retractions > 0 ? "text-danger" : "text-muted-foreground",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card key={metric.title} className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {metric.title}
              </CardTitle>
              <Icon className={`h-4 w-4 ${metric.iconClass}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-3xl font-bold tabular-nums ${metric.valueClass}`}>
                {metric.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
