import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RetractionData } from "@/types/researcher";
import { AlertTriangle, CheckCircle, ExternalLink } from "lucide-react";

interface RetractionAlertProps {
  retractionData: RetractionData;
}

export default function RetractionAlert({ retractionData }: RetractionAlertProps) {
  const hasRetractions = retractionData.count > 0;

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
                {retractionData.count} retracted {retractionData.count === 1 ? 'publication' : 'publications'} found. 
                This may indicate concerns about research integrity.
              </AlertDescription>
            </Alert>
            
            <div className="space-y-3">
              {retractionData.papers.map((paper, index) => (
                <div key={index} className="p-3 rounded-lg bg-danger/5 border border-danger/20">
                  <p className="font-medium text-sm mb-1">{paper.title}</p>
                  <p className="text-xs text-muted-foreground mb-2">Year: {paper.year}</p>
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
            No retracted publications detected in major retraction databases. This is a positive indicator
            of research integrity and publication quality.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
