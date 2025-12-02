import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Publication, CitationDistribution, CitationTrend } from "@/types/researcher";
import { ExternalLink } from "lucide-react";

interface CitationAnalysisProps {
  distribution: CitationDistribution[];
  highestCited?: Publication;
  lowestCited?: Publication;
  highestCitedTrend?: CitationTrend[];
  lowestCitedTrend?: CitationTrend[];
}

export default function CitationAnalysis({
  distribution,
  highestCited,
  lowestCited,
  highestCitedTrend,
  lowestCitedTrend,
}: CitationAnalysisProps) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Citation Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={distribution}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="range" 
                className="text-xs"
                stroke="hsl(var(--foreground))"
              />
              <YAxis 
                className="text-xs"
                stroke="hsl(var(--foreground))"
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                }}
              />
              <Bar 
                dataKey="count" 
                fill="hsl(var(--primary))" 
                radius={[8, 8, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {highestCited && (
          <Card>
            <CardHeader>
              <CardTitle className="text-success">Highest Cited Paper</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="font-medium line-clamp-2">{highestCited.title}</p>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Year: {highestCited.year}</span>
                  <span className="font-semibold text-success">
                    {highestCited.citations} citations
                  </span>
                </div>
                {highestCited.link && (
                  <a
                    href={highestCited.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-sm text-primary hover:underline"
                  >
                    View Paper <ExternalLink className="ml-1 h-3 w-3" />
                  </a>
                )}
              </div>
              
              {highestCitedTrend && highestCitedTrend.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Citation Trend</h4>
                  <ResponsiveContainer width="100%" height={150}>
                    <LineChart data={highestCitedTrend}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="year" 
                        className="text-xs"
                        stroke="hsl(var(--foreground))"
                      />
                      <YAxis 
                        className="text-xs"
                        stroke="hsl(var(--foreground))"
                      />
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "var(--radius)",
                        }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="citations" 
                        stroke="hsl(var(--success))" 
                        strokeWidth={2}
                        dot={{ fill: "hsl(var(--success))" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {lowestCited && (
          <Card>
            <CardHeader>
              <CardTitle className="text-muted-foreground">Lowest Cited Paper</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="font-medium line-clamp-2">{lowestCited.title}</p>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Year: {lowestCited.year}</span>
                  <span>{lowestCited.citations} citations</span>
                </div>
                {lowestCited.link && (
                  <a
                    href={lowestCited.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-sm text-primary hover:underline"
                  >
                    View Paper <ExternalLink className="ml-1 h-3 w-3" />
                  </a>
                )}
              </div>
              
              {lowestCitedTrend && lowestCitedTrend.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Citation Trend</h4>
                  <ResponsiveContainer width="100%" height={150}>
                    <LineChart data={lowestCitedTrend}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="year" 
                        className="text-xs"
                        stroke="hsl(var(--foreground))"
                      />
                      <YAxis 
                        className="text-xs"
                        stroke="hsl(var(--foreground))"
                      />
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "var(--radius)",
                        }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="citations" 
                        stroke="hsl(var(--primary))" 
                        strokeWidth={2}
                        dot={{ fill: "hsl(var(--primary))" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
