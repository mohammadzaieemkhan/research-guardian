import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ResearcherCandidate } from "@/types/researcher";
import { User, Building2, Mail, BookOpen } from "lucide-react";

interface ResearcherDisambiguationProps {
  candidates: ResearcherCandidate[];
  onSelect: (scholarId: string) => void;
  onCancel: () => void;
  isLoading: boolean;
}

export default function ResearcherDisambiguation({
  candidates,
  onSelect,
  onCancel,
  isLoading,
}: ResearcherDisambiguationProps) {
  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Multiple Researchers Found</CardTitle>
        <CardDescription>
          Please select the correct researcher from the list below based on their affiliation and publication details.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {candidates.map((candidate) => (
          <div
            key={candidate.scholarId}
            className="p-4 rounded-lg border border-border hover:border-primary transition-colors cursor-pointer bg-card"
            onClick={() => !isLoading && onSelect(candidate.scholarId)}
          >
            <div className="flex items-start gap-4">
              {candidate.thumbnailUrl ? (
                <img
                  src={candidate.thumbnailUrl}
                  alt={candidate.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                  <User className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
              
              <div className="flex-1 space-y-2">
                <h3 className="font-semibold text-lg">{candidate.name}</h3>
                
                {candidate.affiliation && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Building2 className="h-4 w-4" />
                    <span>{candidate.affiliation}</span>
                  </div>
                )}
                
                {candidate.email && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Mail className="h-4 w-4" />
                    <span>{candidate.email}</span>
                  </div>
                )}
                
                {candidate.citedBy !== undefined && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <BookOpen className="h-4 w-4" />
                    <span>Cited by {candidate.citedBy.toLocaleString()}</span>
                  </div>
                )}
                
                {candidate.interests && candidate.interests.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {candidate.interests.slice(0, 5).map((interest, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 text-xs rounded-full bg-primary/10 text-primary"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(candidate.scholarId);
                }}
                disabled={isLoading}
              >
                Select
              </Button>
            </div>
          </div>
        ))}
        
        <Button variant="ghost" onClick={onCancel} className="w-full mt-4" disabled={isLoading}>
          Cancel
        </Button>
      </CardContent>
    </Card>
  );
}
