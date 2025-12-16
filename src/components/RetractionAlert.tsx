import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { RetractionData } from "@/types/researcher";
import { AlertTriangle, CheckCircle, ExternalLink, AlertCircle } from "lucide-react";

interface RetractionAlertProps {
  retractionData: RetractionData;
}

const getConfidenceBadge = (confidence?: string, needsReview?: boolean) => {
  if (needsReview) {
    return <Badge variant="outline" className="text-warning border-warning">Needs Review</Badge>;
  }
  switch (confidence) {
    case 'high':
      return <Badge variant="destructive">High Confidence</Badge>;
    case 'medium':
      return <Badge variant="secondary" className="bg-warning/20 text-warning-foreground">Medium</Badge>;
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
  const hasRetractions = retractionData.count > 0;
  const highConfidence = retractionData.highConfidenceCount || 0;
  const needsReview = retractionData.needsReviewCount || 0;

  return (
    <Card className={hasRetractions ? "border-danger" : "border-success"}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {hasRetractions ? (
            <>
              <AlertTriangle className="h-5 w-5 text-danger" />
              <span className="text-danger">Retraction Detected</span>
            </>
          ) : (
            <>
              <CheckCircle className="h-5 w-5 text-success" />
              <span className="text-success">No Retractions Found</span>
            </>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {hasRetractions ? (
          <div className="space-y-4">
            <Alert variant="destructive">
              <AlertDescription>
                {retractionData.count} retracted {retractionData.count === 1 ? 'publication' : 'publications'} found
                {highConfidence > 0 && ` (${highConfidence} confirmed)`}
                {needsReview > 0 && ` - ${needsReview} need manual verification`}.
              </AlertDescription>
            </Alert>
            
            {needsReview > 0 && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Some matches have lower confidence and may be false positives. Please verify these manually.
                </AlertDescription>
              </Alert>
            )}
            
            <div className="space-y-3">
              {retractionData.papers.map((paper, index) => (
                <div key={index} className="p-3 rounded-lg bg-danger/5 border border-danger/20">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <p className="font-medium text-sm flex-1">{paper.title}</p>
                    {getConfidenceBadge(paper.matchConfidence, paper.needsReview)}
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mb-2">
                    <span>Year: {paper.year}</span>
                    {paper.matchMethod && (
                      <span className="text-primary">• {getMethodLabel(paper.matchMethod)}</span>
                    )}
                  </div>
                  {paper.reason && (
                    <p className="text-sm text-danger mb-2">Reason: {paper.reason}</p>
                  )}
                  {paper.link && (
                    <a
                      href={paper.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-xs text-primary hover:underline"
                    >
                      View Details <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No retracted publications detected in the Retraction Watch database. This is a positive indicator
            of research integrity and publication quality.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
