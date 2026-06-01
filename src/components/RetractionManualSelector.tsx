import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertTriangle, Building2, MapPin, ExternalLink } from "lucide-react";
import { toast } from "sonner";

interface RetractionRow {
  id: string;
  title: string | null;
  journal?: string | null;
  author?: string | null;
  institution?: string | null;
  country?: string | null;
  reason?: string | null;
  retraction_date?: string | null;
  urls?: string | null;
  original_paper_doi?: string | null;
}

interface RetractionManualSelectorProps {
  authorName: string;
  onApply: (selectedIds: string[]) => void;
}

export default function RetractionManualSelector({ authorName, onApply }: RetractionManualSelectorProps) {
  const [query, setQuery] = useState(authorName);
  const [results, setResults] = useState<RetractionRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    setQuery(authorName);
  }, [authorName]);

  const hasSelection = useMemo(() => selectedIds.size > 0, [selectedIds]);

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const search = async () => {
    if (!query.trim()) {
      toast.error("Enter an author name to search retractions");
      return;
    }
    setIsSearching(true);
    setSelectedIds(new Set());
    try {
      const { data, error } = await supabase
        .from("retractions")
        .select("id,title,journal,author,institution,country,reason,retraction_date,urls,original_paper_doi")
        .ilike("author", `%${query}%`)
        .order("retraction_date", { ascending: false })
        .limit(50);

      if (error) throw error;
      setResults(data || []);
      if (!data || data.length === 0) {
        toast.info("No retractions found for that author name");
      }
    } catch (err) {
      console.error("Retraction search error", err);
      toast.error("Failed to search retractions");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <Card className="w-full max-w-4xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-warning" />
          Manual Retraction Lookup
        </CardTitle>
        <CardDescription>
          Search the retraction database by author and select the exact retractions to use in analysis.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            placeholder="Author name in retraction database"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1"
          />
          <Button onClick={search} disabled={isSearching}>
            {isSearching ? "Searching..." : "Search"}
          </Button>
        </div>

        {results.length > 0 && (
          <div className="max-h-[420px] overflow-y-auto space-y-3 pr-1">
            {results.map((r) => (
              <div
                key={r.id}
                className={`p-4 rounded-lg border transition-colors ${
                  selectedIds.has(r.id) ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/60"
                }`}
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={selectedIds.has(r.id)}
                    onCheckedChange={() => toggleSelection(r.id)}
                    className="mt-1"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-medium text-sm line-clamp-2">{r.title || "Untitled retraction"}</h3>
                      <Badge variant="secondary">{r.retraction_date ? r.retraction_date.split("T")[0] : "Date N/A"}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      {r.author && <span>👤 {r.author}</span>}
                      {r.journal && <span>📰 {r.journal}</span>}
                      {r.institution && (
                        <span className="flex items-center gap-1">
                          <Building2 className="h-3 w-3" />
                          {r.institution}
                        </span>
                      )}
                      {r.country && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {r.country}
                        </span>
                      )}
                    </div>
                    {r.reason && (
                      <p className="text-xs text-muted-foreground italic line-clamp-1">Reason: {r.reason}</p>
                    )}
                    <div className="flex flex-wrap gap-3 text-xs">
                      {r.original_paper_doi && (
                        <a
                          href={`https://doi.org/${r.original_paper_doi}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline inline-flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ExternalLink className="h-3 w-3" />
                          DOI
                        </a>
                      )}
                      {r.urls && (
                        <a
                          href={r.urls}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline inline-flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ExternalLink className="h-3 w-3" />
                          Source
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => onApply(Array.from(selectedIds))}
            disabled={!hasSelection}
            className="flex-1 sm:flex-none"
          >
            Use Selected in Analysis
          </Button>
          <Button variant="outline" onClick={() => setSelectedIds(new Set())} disabled={selectedIds.size === 0}>
            Clear Selection
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

