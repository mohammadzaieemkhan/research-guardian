import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RetractionData } from "@/types/researcher";
import { AlertTriangle, CheckCircle, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react";

interface RetractionAlertProps {
  retractionData: RetractionData;
}

const CONFIDENCE_BADGE: Record<string, string> = {
  high: "text-danger border-danger/40",
  medium: "text-warning border-warning/40",
  low: "text-muted-foreground border-border",
};

export default function RetractionAlert({ retractionData }: RetractionAlertProps) {
  const hasRetractions = retractionData.count > 0;
  const highConfidence = retractionData.highConfidenceCount || 0;
  const needsReview = retractionData.needsReviewCount || 0;

  return (
    <Card className={hasRetractions ? "score-red" : "score-green"}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          {hasRetractions ? (
            <ShieldAlert className="h-4 w-4 text-danger" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-success" />
          )}
          <span className={`text-sm font-semibold uppercase tracking-wide ${hasRetractions ? "text-danger" : "text-success"}`}>
            {hasRetractions ? "Retractions Detected" : "No Retractions Found"}
          </span>
        </CardTitle>
      </CardHeader>

      <CardContent>
        {hasRetractions ? (
          <div className="space-y-4">
            {/* Summary row */}
            <div className="flex items-center gap-4 text-sm">
              <span>
                <strong className="tabular-nums">{retractionData.count}</strong>{" "}
                retracted {retractionData.count === 1 ? "publication" : "publications"} found
              </span>
              {highConfidence > 0 && (
                <Badge variant="outline" className="text-danger border-danger/40">
                  {highConfidence} confirmed
                </Badge>
              )}
              {needsReview > 0 && (
                <Badge variant="outline" className="text-warning border-warning/40">
                  {needsReview} need review
                </Badge>
              )}
            </div>

            {needsReview > 0 && (
              <p className="text-xs text-muted-foreground border-l-2 border-warning/60 pl-3">
                Some matches have lower confidence and may be false positives. Manual verification is recommended.
              </p>
            )}

            {/* Retracted paper list */}
            <div className="divide-y divide-border/50 max-h-[190px] overflow-y-auto pr-1">
              {retractionData.papers.map((paper, index) => (
                <div key={index} className="py-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-medium leading-snug flex-1">
                      {paper.title}
                    </p>
                    {paper.matchConfidence && (
                      <Badge
                        variant="outline"
                        className={`text-[10px] shrink-0 ${
                          paper.needsReview
                            ? "text-warning border-warning/40"
                            : CONFIDENCE_BADGE[paper.matchConfidence] || ""
                        }`}
                      >
                        {paper.needsReview ? "Needs Review" : paper.matchConfidence}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                    {paper.year && <span>Year: {paper.year}</span>}
                    {paper.matchMethod && (
                      <span className="text-primary">{paper.matchMethod}</span>
                    )}
                  </div>

                  {paper.reason && (
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      <span className="font-medium">Reason:</span> {paper.reason}
                    </p>
                  )}

                  {paper.link && (
                    <a
                      href={paper.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                    >
                      View retraction notice
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5">
            <CheckCircle className="h-4 w-4 text-success mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              No retracted publications detected in the Retraction Watch database. This is a{" "}
              <strong className="text-success">positive indicator</strong> of research integrity.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
