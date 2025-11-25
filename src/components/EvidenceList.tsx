import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExternalLink, AlertCircle, AlertTriangle, CheckCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Evidence {
  title: string;
  type: "concern" | "warning" | "positive";
  description: string;
  link?: string;
}

interface EvidenceListProps {
  evidence: Evidence[];
}

export default function EvidenceList({ evidence }: EvidenceListProps) {
  const getIcon = (type: string) => {
    switch (type) {
      case "concern":
        return <AlertCircle className="h-4 w-4 text-danger" />;
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-warning" />;
      case "positive":
        return <CheckCircle className="h-4 w-4 text-success" />;
      default:
        return null;
    }
  };

  const getBadgeClass = (type: string) => {
    switch (type) {
      case "concern":
        return "bg-danger/10 text-danger border-danger/20";
      case "warning":
        return "bg-warning/10 text-warning border-warning/20";
      case "positive":
        return "bg-success/10 text-success border-success/20";
      default:
        return "";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Evidence & Key Findings</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {evidence.map((item, index) => (
          <div key={index} className="flex gap-3 p-3 rounded-lg border bg-card">
            <div className="flex-shrink-0 mt-0.5">{getIcon(item.type)}</div>
            <div className="flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-medium">{item.title}</h4>
                <Badge variant="outline" className={getBadgeClass(item.type)}>
                  {item.type}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{item.description}</p>
              {item.link && (
                <a
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-xs text-primary hover:underline"
                >
                  View source
                  <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
