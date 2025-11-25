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
      color: "text-primary",
    },
    {
      title: "Total Citations",
      value: totalCitations,
      icon: Quote,
      color: "text-accent",
    },
    {
      title: "h-index",
      value: hIndex,
      icon: TrendingUp,
      color: "text-success",
    },
    {
      title: "Retractions",
      value: retractions,
      icon: Ban,
      color: retractions > 0 ? "text-danger" : "text-muted-foreground",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card key={metric.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{metric.title}</CardTitle>
              <Icon className={`h-4 w-4 ${metric.color}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${metric.color}`}>{metric.value.toLocaleString()}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
