import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Search, Loader2 } from "lucide-react";

interface ResearcherInputProps {
  onSubmit: (type: string, value: string) => void;
  isLoading: boolean;
}

export default function ResearcherInput({ onSubmit, isLoading }: ResearcherInputProps) {
  const [inputType, setInputType] = useState("url");
  const [inputValue, setInputValue] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onSubmit(inputType, inputValue.trim());
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="text-2xl">Research Integrity Checker</CardTitle>
        <CardDescription>
          Analyze researcher profiles to assess publication integrity and identify potential risks
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <Tabs value={inputType} onValueChange={setInputType} className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="url">Scholar URL</TabsTrigger>
              <TabsTrigger value="scholar_id">Scholar ID</TabsTrigger>
              <TabsTrigger value="orcid">ORCID ID</TabsTrigger>
            </TabsList>
            <TabsContent value="url" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="url">Google Scholar URL</Label>
                <Input
                  id="url"
                  placeholder="https://scholar.google.com/citations?user=..."
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </TabsContent>
            <TabsContent value="scholar_id" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="scholar_id">Google Scholar ID</Label>
                <Input
                  id="scholar_id"
                  placeholder="e.g., abc123DEF"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </TabsContent>
            <TabsContent value="orcid" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="orcid">ORCID ID</Label>
                <Input
                  id="orcid"
                  placeholder="e.g., 0000-0002-1825-0097"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </TabsContent>
          </Tabs>
          <Button type="submit" className="w-full mt-6" disabled={isLoading || !inputValue.trim()}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Search className="mr-2 h-4 w-4" />
                Analyze Researcher
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
