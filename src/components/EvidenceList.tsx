import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, AlertTriangle, CheckCircle } from "lucide-react";

interface Evidence {
  title: string;
  type: "concern" | "warning" | "positive";
  description: string;
  link?: string;
}

interface EvidenceListProps {
  evidence: Evidence[];
  citationQuality?: { score: number; label: string; note?: string };
  hIndex?: number;
}

const TYPE_CONFIG = {
  concern: {
    Icon: AlertCircle,
    iconClass: "text-danger",
    rowClass: "border-l-2 border-danger/60",
  },
  warning: {
    Icon: AlertTriangle,
    iconClass: "text-warning",
    rowClass: "border-l-2 border-warning/60",
  },
  positive: {
    Icon: CheckCircle,
    iconClass: "text-success",
    rowClass: "border-l-2 border-success/60",
  },
};

export default function EvidenceList({ evidence, citationQuality, hIndex }: EvidenceListProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Key Findings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {evidence.map((item, index) => {
          const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.positive;
          const Icon = cfg.Icon;

          return (
            <div
              key={index}
              className={`flex gap-3 p-3 rounded-sm bg-muted/20 ${cfg.rowClass}`}
            >
              <Icon className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${cfg.iconClass}`} />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">{item.title}</p>
                <p className="text-xs text-muted-foreground leading-snug">{item.description}</p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
