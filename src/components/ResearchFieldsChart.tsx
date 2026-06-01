import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { ResearchField } from "@/types/researcher";

interface ResearchFieldsChartProps {
  fields: ResearchField[];
}

// Muted, desaturated academic palette
const FIELD_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--muted-foreground))",
];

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

export default function ResearchFieldsChart({ fields }: ResearchFieldsChartProps) {
  const topField = fields.length > 0 ? fields[0] : null;

  // Use a horizontal bar chart – more readable for field names
  const chartData = fields.map((f) => ({ name: f.field, count: f.count, pct: f.percentage }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Research Fields Distribution
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {topField && (
          <div className="flex items-center justify-between p-3 bg-muted/40 rounded border border-border/60">
            <div>
              <p className="label-caps">Primary Field</p>
              <p className="text-sm font-semibold text-foreground mt-0.5">{topField.field}</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold tabular-nums text-primary">
                {topField.percentage.toFixed(1)}%
              </p>
              <p className="text-xs text-muted-foreground">{topField.count} papers</p>
            </div>
          </div>
        )}

        <ResponsiveContainer width="100%" height={Math.max(180, fields.length * 32)}>
          <BarChart data={chartData} layout="vertical" barCategoryGap="25%">
            <CartesianGrid
              strokeDasharray="4 4"
              stroke="hsl(var(--border))"
              horizontal={false}
            />
            <XAxis
              type="number"
              tick={AXIS_STYLE}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={AXIS_STYLE}
              axisLine={false}
              tickLine={false}
              width={110}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: "hsl(var(--muted))", opacity: 0.5 }}
              formatter={(value: number, _: string, props: any) => [
                `${value} papers (${props.payload.pct.toFixed(1)}%)`,
                "Count",
              ]}
            />
            <Bar dataKey="count" radius={[0, 2, 2, 0]} maxBarSize={18}>
              {chartData.map((_, index) => (
                <Cell key={`cell-${index}`} fill={FIELD_COLORS[index % FIELD_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        {/* Simple table legend */}
        <div className="divide-y divide-border/50 max-h-[120px] overflow-y-auto pr-1">
          {fields.map((field, index) => (
            <div key={field.field} className="flex items-center justify-between py-1.5 text-xs">
              <div className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: FIELD_COLORS[index % FIELD_COLORS.length] }}
                />
                <span className="text-foreground">{field.field}</span>
              </div>
              <span className="text-muted-foreground tabular-nums">
                {field.count} papers · {field.percentage.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
