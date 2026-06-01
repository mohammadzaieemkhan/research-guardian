import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { RetractionData } from "@/types/researcher";
import { AlertTriangle, CheckCircle, ExternalLink, AlertCircle, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

interface RetractionAlertProps {
  retractionData: RetractionData;
}

const getConfidenceBadge = (confidence?: string, needsReview?: boolean) => {
  if (needsReview) {
    return <Badge variant="outline" className="text-warning border-warning/50 bg-warning/10">Needs Review</Badge>;
  }
  switch (confidence) {
    case 'high':
      return <Badge variant="destructive">High Confidence</Badge>;
    case 'medium':
      return <Badge variant="secondary" className="bg-warning/10 text-warning border-warning/30">Medium</Badge>;
    case 'low':
      return <Badge variant="outline" className="text-muted-foreground">Low Confidence</Badge>;
    default:
      return null;
  }
};

const getMethodLabel = (method?: string) => {
  switch (method) {
    case 'DOI':
      return 'Matched by DOI';
    case 'title':
      return 'Matched by title';
    case 'author+institution+journal':
      return 'Matched by author + institution + journal';
    case 'author+institution':
      return 'Matched by author + institution';
    case 'author+journal':
      return 'Matched by author + journal';
    case 'author+partial_title':
      return 'Partial match (author + similar title)';
    case 'keyword':
      return 'Keyword detection in title';
    default:
      return method || 'Database match';
  }
};

export default function RetractionAlert({ retractionData }: RetractionAlertProps) {
  const [mounted, setMounted] = useState(false);
  const hasRetractions = retractionData.count > 0;
  const highConfidence = retractionData.highConfidenceCount || 0;
  const needsReview = retractionData.needsReviewCount || 0;

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Card className={`
      relative
      ${hasRetractions
        ? "border-danger/40"
        : "border-success/40"
      }
    `}>
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          {hasRetractions ? (
            <>
              <div className="p-2 rounded-lg bg-danger/10">
                <ShieldAlert className="h-5 w-5 text-danger" />
              </div>
              <span className="text-danger font-semibold">Retraction Detected</span>
            </>
          ) : (
            <>
              <div className="p-2 rounded-lg bg-success/10">
                <ShieldCheck className="h-5 w-5 text-success" />
              </div>
              <span className="text-success font-semibold">No Retractions Found</span>
            </>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent>
        {hasRetractions ? (
          <div className="space-y-4">
            <Alert variant="destructive" className="border-danger/40 bg-danger/5">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="font-medium">
                <span className="text-xl font-bold mr-2">{retractionData.count}</span>
                retracted {retractionData.count === 1 ? 'publication' : 'publications'} found
                {highConfidence > 0 && (
                  <span className="text-danger"> ({highConfidence} confirmed)</span>
                )}
                {needsReview > 0 && (
                  <span className="text-warning"> - {needsReview} need manual verification</span>
                )}
                .
              </AlertDescription>
            </Alert>

            {needsReview > 0 && (
              <Alert className="border-warning/40 bg-warning/5">
                <AlertCircle className="h-4 w-4 text-warning" />
                <AlertDescription>
                  Some matches have lower confidence and may be false positives. Please verify these manually.
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-3">
              {retractionData.papers.map((paper, index) => (
                <div
                  key={index}
                  className="p-4 rounded-lg bg-muted/50 border border-border hover:bg-muted/80 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <p className="font-medium text-sm flex-1">
                      {paper.title}
                    </p>
                    {getConfidenceBadge(paper.matchConfidence, paper.needsReview)}
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mb-2">
                    <Badge variant="outline">
                      Year: {paper.year}
                    </Badge>
                    {paper.matchMethod && (
                      <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                        {getMethodLabel(paper.matchMethod)}
                      </Badge>
                    )}
                  </div>
                  {paper.reason && (
                    <p className="text-sm text-muted-foreground mb-2 p-2 rounded bg-muted border border-border">
                      <strong>Reason:</strong> {paper.reason}
                    </p>
                  )}
                  {paper.link && (
                    <a
                      href={paper.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-xs text-primary hover:underline"
                    >
                      View Details
                      <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 p-4 rounded-lg bg-success/5 border border-success/20">
            <CheckCircle className="h-5 w-5 text-success mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              No retracted publications detected in the Retraction Watch database. This is a
              <strong className="text-success"> positive indicator</strong> of research integrity
              and publication quality.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
