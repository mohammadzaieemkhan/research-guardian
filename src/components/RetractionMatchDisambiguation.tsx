import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertTriangle, Building2, Calendar, BookOpen, ExternalLink, User, ChevronDown, ChevronUp } from "lucide-react";
import { useMemo, useState } from "react";

interface RetractionMatch {
  retraction: {
    id: string;
    title: string;
    journal?: string;
    author?: string;
    authors?: string[];
    institution?: string;
    country?: string;
    reason?: string;
    retractionDate?: string;
    urls?: string;
    originalPaperDoi?: string;
    originalPaperPubmedId?: string;
    matchLevel?: string;
  };
  confidence: number;
  matchReason: string;
  matchMethod: string;
  matchedAuthor?: string;
}

interface RetractionMatchDisambiguationProps {
  matches: RetractionMatch[];
  researcherName: string;
  onConfirm: (selectedIds: string[]) => void;
  onSkip: () => void;
  onNoneMatch: () => void;
  isLoading: boolean;
}

// Truncate long text with ellipsis
const truncateText = (text: string, maxLength: number): string => {
  if (!text || text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

// Get first institution from a semi-colon separated list
const getFirstInstitution = (institution: string | undefined): string | null => {
  if (!institution) return null;
  const first = institution.split(/[;,]/).map(s => s.trim()).filter(Boolean)[0];
  return first ? truncateText(first, 60) : null;
};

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
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const sortedMatches = useMemo(() => [...matches].sort((a, b) => b.confidence - a.confidence), [matches]);

  const toggleSelection = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const toggleExpanded = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSet = new Set(expandedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedIds(newSet);
  };

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 90) {
      return (
        <Badge className="bg-red-500/90 text-white border-0 text-xs px-2 py-0.5">
          {confidence}%
          <span className="ml-1 text-[10px] opacity-80">High</span>
        </Badge>
      );
    }
    if (confidence >= 70) {
      return (
        <Badge className="bg-amber-500/90 text-white border-0 text-xs px-2 py-0.5">
          {confidence}%
          <span className="ml-1 text-[10px] opacity-80">Medium</span>
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="text-xs px-2 py-0.5">
        {confidence}%
        <span className="ml-1 text-[10px] opacity-60">Low</span>
      </Badge>
    );
  };

  // Render just the matched author prominently
  const renderMatchedAuthor = (match: RetractionMatch) => {
    if (!match.matchedAuthor) return null;
    return (
      <div className="flex items-center gap-2">
        <User className="h-3.5 w-3.5 text-primary" />
        <span className="font-medium text-primary bg-primary/10 px-2 py-0.5 rounded text-sm">
          {match.matchedAuthor}
        </span>
      </div>
    );
  };

  // Get year from date
  const getYear = (dateStr: string | undefined): string | null => {
    if (!dateStr) return null;
    try {
      return new Date(dateStr).getFullYear().toString();
    } catch {
      return null;
    }
  };

  return (
    <Card className="w-full max-w-3xl border-border">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          Multiple Possible Retractions Found
        </CardTitle>
        <CardDescription className="text-sm">
          Select which retractions belong to "<span className="font-medium text-foreground">{researcherName}</span>".
          High-confidence matches are pre-selected.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="max-h-[450px] overflow-y-auto space-y-2 pr-1">
          {sortedMatches.map((match) => {
            const isSelected = selectedIds.has(match.retraction.id);
            const isExpanded = expandedIds.has(match.retraction.id);
            const firstInstitution = getFirstInstitution(match.retraction.institution);
            const year = getYear(match.retraction.retractionDate);

            return (
              <div
                key={match.retraction.id}
                className={`p-3 rounded-lg border transition-all cursor-pointer ${isSelected
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/30 hover:bg-muted/30'
                  }`}
                onClick={() => toggleSelection(match.retraction.id)}
              >
                {/* Top Row: Checkbox, Title, Confidence */}
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleSelection(match.retraction.id)}
                    className="mt-0.5"
                  />

                  <div className="flex-1 min-w-0">
                    {/* Title */}
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-medium text-sm leading-snug line-clamp-2">
                        {match.retraction.title}
                      </h3>
                      {getConfidenceBadge(match.confidence)}
                    </div>

                    {/* Key Info Row - Most Important */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      {/* Matched Author - PROMINENT */}
                      {renderMatchedAuthor(match)}

                      {/* Year */}
                      {year && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          <span>{year}</span>
                        </div>
                      )}

                      {/* First Institution - TRUNCATED */}
                      {firstInstitution && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Building2 className="h-3 w-3" />
                          <span>{firstInstitution}</span>
                        </div>
                      )}
                    </div>

                    {/* Journal */}
                    {match.retraction.journal && (
                      <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <BookOpen className="h-3 w-3" />
                        <span className="line-clamp-1">{match.retraction.journal}</span>
                      </div>
                    )}

                    {/* Expandable Section */}
                    {(match.retraction.reason || match.retraction.institution) && (
                      <button
                        onClick={(e) => toggleExpanded(match.retraction.id, e)}
                        className="mt-2 flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="h-3 w-3" />
                            Show less
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3 w-3" />
                            Show details
                          </>
                        )}
                      </button>
                    )}

                    {/* Expanded Details */}
                    {isExpanded && (
                      <div className="mt-3 space-y-3 text-xs bg-muted/30 p-3 rounded-lg border border-border/50">
                        {/* Institutions - as bullet list - SHOW ALL */}
                        {match.retraction.institution && (() => {
                          // Split by semicolons OR by period followed by space and capital letter (new institution)
                          // Also handle "Country." followed by next institution
                          const institutions = match.retraction.institution
                            .split(/;\s*|\.\s+(?=[A-Z])/)
                            .map(i => i.trim().replace(/\.$/, '')) // Remove trailing periods
                            .filter(i => i.length > 10); // Filter out very short fragments

                          return (
                            <div>
                              <div className="font-semibold text-foreground mb-1.5 flex items-center gap-1">
                                <Building2 className="h-3 w-3" />
                                Institutions ({institutions.length})
                              </div>
                              <ul className="space-y-1.5 text-muted-foreground ml-4 max-h-48 overflow-y-auto">
                                {institutions.map((inst, idx) => (
                                  <li key={idx} className="list-disc list-outside pl-1">
                                    {inst}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })()}

                        {/* Authors - as comma separated with matched one highlighted */}
                        {match.retraction.author && (
                          <div>
                            <div className="font-semibold text-foreground mb-1.5 flex items-center gap-1">
                              <User className="h-3 w-3" />
                              All Authors
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {match.retraction.author
                                .split(/[;,]/)
                                .map(a => a.trim())
                                .filter(Boolean)
                                .slice(0, 10) // Show max 10 authors
                                .map((author, idx) => {
                                  const isMatched = match.matchedAuthor &&
                                    author.toLowerCase().includes(match.matchedAuthor.toLowerCase());
                                  return (
                                    <span
                                      key={idx}
                                      className={`px-1.5 py-0.5 rounded text-xs ${isMatched
                                        ? 'bg-primary/20 text-primary font-medium'
                                        : 'bg-muted text-muted-foreground'
                                        }`}
                                    >
                                      {author}
                                    </span>
                                  );
                                })}
                              {match.retraction.author.split(/[;,]/).filter(Boolean).length > 10 && (
                                <span className="text-muted-foreground/60 italic text-xs px-1.5 py-0.5">
                                  +{match.retraction.author.split(/[;,]/).filter(Boolean).length - 10} more
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Reason - as bullet list of key points */}
                        {match.retraction.reason && (
                          <div>
                            <div className="font-semibold text-foreground mb-1.5">
                              Retraction Reasons
                            </div>
                            <ul className="space-y-1 text-muted-foreground ml-4">
                              {match.retraction.reason
                                .split(/[;]/)
                                .map(r => r.trim())
                                .filter(Boolean)
                                .slice(0, 4) // Show max 4 reasons
                                .map((reason, idx) => (
                                  <li key={idx} className="list-disc list-outside">
                                    {reason.length > 100 ? reason.substring(0, 100) + '...' : reason}
                                  </li>
                                ))}
                            </ul>
                          </div>
                        )}

                        {/* Links */}
                        <div className="flex gap-4 pt-2 border-t border-border/50">
                          {match.retraction.originalPaperDoi && (
                            <a
                              href={`https://doi.org/${match.retraction.originalPaperDoi}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline inline-flex items-center gap-1 font-medium"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ExternalLink className="h-3 w-3" />
                              View DOI
                            </a>
                          )}
                          {match.retraction.urls && (
                            <a
                              href={match.retraction.urls}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline inline-flex items-center gap-1 font-medium"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ExternalLink className="h-3 w-3" />
                              Retraction Watch
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-3 border-t">
          <Button
            onClick={() => onConfirm(Array.from(selectedIds))}
            disabled={isLoading}
            className="flex-1"
          >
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
