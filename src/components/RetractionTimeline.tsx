import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { RetractionTimelineItem } from "@/types/researcher";

interface RetractionTimelineProps {
  timeline: RetractionTimelineItem[];
}

export default function RetractionTimeline({ timeline }: RetractionTimelineProps) {
  if (!timeline || timeline.length === 0) {
    return null;
  }

  const chartData = timeline.map((item) => ({
    year: item.year.toString(),
    count: item.count,
    papers: item.papers.map(p => p.title).join(", "),
  }));

  return (
    <Card className="border-danger">
      <CardHeader>
        <CardTitle className="text-danger">Retraction Timeline</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis
              dataKey="year"
              className="text-xs"
              stroke="hsl(var(--foreground))"
            />
            <YAxis
              className="text-xs"
              stroke="hsl(var(--foreground))"
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "var(--radius)",
              }}
              formatter={(value: number, name: string, props: any) => {
                return [
                  <div key="tooltip" className="space-y-1">
                    <div className="font-semibold">{value} retraction(s)</div>
                    {props.payload.papers && (
                      <div className="text-xs text-muted-foreground max-w-xs truncate">
                        {props.payload.papers}
                      </div>
                    )}
                  </div>,
                  "",
                ];
              }}
            />
            <Bar
              dataKey="count"
              fill="hsl(var(--danger))"
              radius={[8, 8, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
