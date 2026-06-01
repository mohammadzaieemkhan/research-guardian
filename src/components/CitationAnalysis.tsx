import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line,
} from "recharts";
import { Publication, CitationDistribution, CitationTrend } from "@/types/researcher";
import { ExternalLink } from "lucide-react";

interface CitationAnalysisProps {
  distribution: CitationDistribution[];
  highestCited?: Publication;
  highestCitedTrend?: CitationTrend[];
}

const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "4px",
  fontSize: "12px",
  boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
};

const AXIS_STYLE = {
  fontSize: 11,
  fill: "hsl(var(--muted-foreground))",
};

export default function CitationAnalysis({
  distribution,
  highestCited,
  highestCitedTrend,
}: CitationAnalysisProps) {
  return (
    <div className={highestCited ? "grid grid-cols-1 md:grid-cols-2 gap-3" : "w-full"}>
      <Card className="flex flex-col h-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Citation Distribution
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-grow flex flex-col justify-center">
          <ResponsiveContainer width="100%" height={highestCited ? 200 : 240}>
            <BarChart data={distribution} barCategoryGap="30%">
              <CartesianGrid
                strokeDasharray="4 4"
                stroke="hsl(var(--border))"
                vertical={false}
              />
              <XAxis
                dataKey="range"
                tick={AXIS_STYLE}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={AXIS_STYLE}
                axisLine={false}
                tickLine={false}
                width={30}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ fill: "hsl(var(--muted))", opacity: 0.5 }}
              />
              <Bar
                dataKey="count"
                fill="hsl(var(--chart-1))"
                radius={[2, 2, 0, 0]}
                name="Papers"
                maxBarSize={30}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {highestCited && (
        <Card className="flex flex-col h-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Highest Cited Paper
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 flex-grow flex flex-col justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold leading-snug line-clamp-2" title={highestCited.title}>
                {highestCited.title}
              </p>
              <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                <span>Published {highestCited.year}</span>
                <span className="font-semibold text-success">
                  {highestCited.citations.toLocaleString()} citations
                </span>
                {highestCited.journal && <span className="truncate max-w-[120px]">{highestCited.journal}</span>}
              </div>
              {highestCited.link && (
                <a
                  href={highestCited.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline"
                >
                  View on Google Scholar
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>

            {highestCitedTrend && highestCitedTrend.length > 0 && (
              <div className="pt-1 flex-grow flex flex-col justify-end">
                <p className="label-caps mb-1">Citation Trend</p>
                <ResponsiveContainer width="100%" height={90}>
                  <LineChart data={highestCitedTrend}>
                    <CartesianGrid
                      strokeDasharray="4 4"
                      stroke="hsl(var(--border))"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="year"
                      tick={AXIS_STYLE}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => String(v).slice(0, 4)}
                    />
                    <YAxis
                      tick={AXIS_STYLE}
                      axisLine={false}
                      tickLine={false}
                      width={30}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelFormatter={(v) => `Year: ${String(v).slice(0, 4)}`}
                    />
                    <Line
                      type="monotone"
                      dataKey="citations"
                      stroke="hsl(var(--chart-3))"
                      strokeWidth={1.5}
                      dot={{ fill: "hsl(var(--chart-3))", r: 2.5 }}
                      activeDot={{ r: 4 }}
                      name="Citations"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
