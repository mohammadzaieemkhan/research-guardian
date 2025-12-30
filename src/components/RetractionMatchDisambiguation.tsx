import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertTriangle, Building2, MapPin, FileWarning, ExternalLink } from "lucide-react";
import { useState } from "react";

interface RetractionMatch {
  retraction: {
    id: string;
    title: string;
    journal?: string;
    author?: string;
    institution?: string;
    country?: string;
    reason?: string;
    retractionDate?: string;
    urls?: string;
  };
  confidence: number;
  matchReason: string;
  matchMethod: string;
}

interface RetractionMatchDisambiguationProps {
  matches: RetractionMatch[];
  researcherName: string;
  onConfirm: (selectedIds: string[]) => void;
  onSkip: () => void;
  onNoneMatch: () => void;
  isLoading: boolean;
}

export default function RetractionMatchDisambiguation({
  matches,
  researcherName,
  onConfirm,
  onSkip,
  onNoneMatch,
  isLoading,
}: RetractionMatchDisambiguationProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(matches.filter(m => m.confidence >= 80).map(m => m.retraction.id))
  );

  const toggleSelection = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 90) return <Badge className="bg-danger text-danger-foreground">{confidence}% High</Badge>;
    if (confidence >= 70) return <Badge className="bg-warning text-warning-foreground">{confidence}% Medium</Badge>;
    return <Badge variant="secondary">{confidence}% Low</Badge>;
  };

  return (
    <Card className="w-full max-w-4xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-warning" />
          Multiple Possible Retractions Found
        </CardTitle>
        <CardDescription>
          Select which retractions belong to "{researcherName}". 
          High-confidence matches are pre-selected.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-h-[400px] overflow-y-auto space-y-3 pr-2">
          {matches.map((match) => (
            <div
              key={match.retraction.id}
              className={`p-4 rounded-lg border transition-colors cursor-pointer ${
                selectedIds.has(match.retraction.id) 
                  ? 'border-primary bg-primary/5' 
                  : 'border-border hover:border-muted-foreground/50'
              }`}
              onClick={() => toggleSelection(match.retraction.id)}
            >
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={selectedIds.has(match.retraction.id)}
                  onCheckedChange={() => toggleSelection(match.retraction.id)}
                  className="mt-1"
                />
                <div className="flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-sm line-clamp-2">{match.retraction.title}</h3>
                    {getConfidenceBadge(match.confidence)}
                  </div>
                  
                  <p className="text-xs text-muted-foreground">{match.matchReason}</p>
                  
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {match.retraction.journal && (
                      <span>📰 {match.retraction.journal}</span>
                    )}
                    {match.retraction.institution && (
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3 w-3" />
                        {match.retraction.institution}
                      </span>
                    )}
                    {match.retraction.country && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {match.retraction.country}
                      </span>
                    )}
                    {match.retraction.retractionDate && (
                      <span>📅 {new Date(match.retraction.retractionDate).getFullYear()}</span>
                    )}
                  </div>

                  {match.retraction.reason && (
                    <p className="text-xs text-muted-foreground italic line-clamp-1">
                      Reason: {match.retraction.reason}
                    </p>
                  )}

                  {match.retraction.urls && (
                    <a
                      href={match.retraction.urls}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink className="h-3 w-3" />
                      View Details
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        
        <div className="flex flex-wrap gap-2 pt-4 border-t">
          <Button 
            onClick={() => onConfirm(Array.from(selectedIds))}
            disabled={isLoading}
            className="flex-1"
          >
            <FileWarning className="mr-2 h-4 w-4" />
            Confirm Selected ({selectedIds.size})
          </Button>
          <Button 
            variant="outline" 
            onClick={onNoneMatch}
            disabled={isLoading}
          >
            None Match
          </Button>
          <Button 
            variant="ghost" 
            onClick={onSkip}
            disabled={isLoading}
          >
            Skip
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
