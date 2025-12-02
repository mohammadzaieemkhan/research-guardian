import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, Users } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface BatchAnalysisInputProps {
  onSubmit: (researchers: Array<{ type: string; value: string }>) => void;
  isLoading: boolean;
}

export default function BatchAnalysisInput({ onSubmit, isLoading }: BatchAnalysisInputProps) {
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const lines = inputText.trim().split('\n').filter(line => line.trim());
    if (lines.length === 0) {
      setError("Please enter at least one researcher identifier");
      return;
    }

    if (lines.length > 10) {
      setError("Maximum 10 researchers allowed per batch");
      return;
    }

    const researchers = lines.map(line => {
      const trimmed = line.trim();
      // Check if it's a URL
      if (trimmed.includes('scholar.google')) {
        return { type: 'url', value: trimmed };
      }
      // Otherwise treat as Scholar ID
      return { type: 'scholar_id', value: trimmed };
    });

    onSubmit(researchers);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Batch Analysis
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="batch-input">
              Enter Scholar URLs or IDs (one per line, max 10)
            </Label>
            <Textarea
              id="batch-input"
              placeholder="https://scholar.google.com/citations?user=ABCD1234&#10;EFGH5678&#10;https://scholar.google.com/citations?user=IJKL9012"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={8}
              className="font-mono text-sm"
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analyzing Batch...
              </>
            ) : (
              "Analyze Batch"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
