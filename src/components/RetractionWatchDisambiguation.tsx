import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RetractionWatchAuthor } from "@/types/researcher";
import { AlertTriangle, Building2, MapPin, FileWarning } from "lucide-react";

interface RetractionWatchDisambiguationProps {
  candidates: RetractionWatchAuthor[];
  researcherName: string;
  onSelect: (authorName: string) => void;
  onSkip: () => void;
  isLoading: boolean;
}

export default function RetractionWatchDisambiguation({
  candidates,
  researcherName,
  onSelect,
  onSkip,
  isLoading,
}: RetractionWatchDisambiguationProps) {
  const getConfidenceBadge = (confidence: 'high' | 'medium' | 'low') => {
    switch (confidence) {
      case 'high':
        return <Badge className="bg-success text-success-foreground">High Confidence</Badge>;
      case 'medium':
        return <Badge className="bg-warning text-warning-foreground">Medium Confidence</Badge>;
      case 'low':
        return <Badge className="bg-danger text-danger-foreground">Low Confidence</Badge>;
    }
  };

  return (
    <Card className="w-full max-w-3xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-warning" />
          Retraction Watch Author Matching
        </CardTitle>
        <CardDescription>
          Multiple authors found in Retraction Watch database matching "{researcherName}". 
          Please select the correct author or skip if none match.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {candidates.map((candidate, index) => (
          <div
            key={`${candidate.authorName}-${index}`}
            className="p-4 rounded-lg border border-border hover:border-warning transition-colors bg-card"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="font-semibold text-lg">{candidate.authorName}</h3>
                  {getConfidenceBadge(candidate.matchConfidence)}
                  <Badge variant="destructive" className="flex items-center gap-1">
                    <FileWarning className="h-3 w-3" />
                    {candidate.retractionCount} Retraction{candidate.retractionCount > 1 ? 's' : ''}
                  </Badge>
                </div>

                <p className="text-sm text-muted-foreground">{candidate.matchReason}</p>
                
                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                  {candidate.institution && (
                    <div className="flex items-center gap-1">
                      <Building2 className="h-4 w-4" />
                      <span>{candidate.institution}</span>
                    </div>
                  )}
                  {candidate.country && (
                    <div className="flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      <span>{candidate.country}</span>
                    </div>
                  )}
                </div>

                {candidate.samplePapers.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Sample Retracted Papers:</p>
                    <ul className="text-xs text-muted-foreground space-y-1">
                      {candidate.samplePapers.slice(0, 3).map((paper, idx) => (
                        <li key={idx} className="truncate">
                          • {paper.title} {paper.journal && `(${paper.journal})`} {paper.year && `[${paper.year}]`}
                        </li>
                      ))}
                      {candidate.samplePapers.length > 3 && (
                        <li className="text-muted-foreground/70">
                          ...and {candidate.samplePapers.length - 3} more
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => onSelect(candidate.authorName)}
                disabled={isLoading}
                className="shrink-0"
              >
                Select
              </Button>
            </div>
          </div>
        ))}
        
        <div className="flex gap-2 pt-4">
          <Button 
            variant="secondary" 
            onClick={onSkip} 
            className="flex-1" 
            disabled={isLoading}
          >
            No Match - Skip Retraction Check
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
