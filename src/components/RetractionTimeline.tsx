import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { RetractionTimelineItem } from "@/types/researcher";

interface RetractionTimelineProps {
  timeline: RetractionTimelineItem[];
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

export default function RetractionTimeline({ timeline }: RetractionTimelineProps) {
  if (!timeline || timeline.length === 0) {
    return null;
  }

  const chartData = timeline.map((item) => ({
    year: item.year.toString(),
    count: item.count,
    papers: item.papers.map((p) => p.title).join("; "),
  }));

  return (
    <Card className="score-red">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Retraction Timeline
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={chartData} barCategoryGap="35%">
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
            />
            <YAxis
              tick={AXIS_STYLE}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              width={24}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: "hsl(var(--muted))", opacity: 0.5 }}
              formatter={(value: number, _: string, props: any) => [
                `${value} retraction${value !== 1 ? "s" : ""}`,
                props.payload.papers ? props.payload.papers.slice(0, 60) + (props.payload.papers.length > 60 ? "…" : "") : "",
              ]}
            />
            <Bar
              dataKey="count"
              fill="hsl(var(--danger))"
              radius={[2, 2, 0, 0]}
              name="Retractions"
              maxBarSize={30}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
