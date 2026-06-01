import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { ResearchField } from "@/types/researcher";
import { Atom } from "lucide-react";

interface ResearchFieldsChartProps {
  fields: ResearchField[];
}

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--accent))",
];

export default function ResearchFieldsChart({ fields }: ResearchFieldsChartProps) {
  const topField = fields.length > 0 ? fields[0] : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Atom className="h-5 w-5" />
          Research Fields Distribution
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {topField && (
          <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
            <p className="text-sm text-muted-foreground mb-1">Primary Research Field</p>
            <p className="text-lg font-semibold text-primary">{topField.field}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {topField.percentage.toFixed(1)}% of publications ({topField.count} papers)
            </p>
          </div>
        )}

        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={fields}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ field, percentage, cx, cy, midAngle, innerRadius, outerRadius }) => {
                const RADIAN = Math.PI / 180;
                const radius = outerRadius + 25;
                const x = cx + radius * Math.cos(-midAngle * RADIAN);
                const y = cy + radius * Math.sin(-midAngle * RADIAN);
                return (
                  <text
                    x={x}
                    y={y}
                    fill="hsl(var(--foreground))"
                    textAnchor={x > cx ? 'start' : 'end'}
                    dominantBaseline="central"
                    fontSize={12}
                  >
                    {`${field}: ${percentage.toFixed(0)}%`}
                  </text>
                );
              }}
              outerRadius={80}
              fill="hsl(var(--primary))"
              dataKey="count"
            >
              {fields.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "var(--radius)",
                color: "hsl(var(--foreground))",
              }}
              labelStyle={{
                color: "hsl(var(--foreground))",
              }}
              itemStyle={{
                color: "hsl(var(--foreground))",
              }}
              formatter={(value: number, name: string, props: any) => [
                `${value} papers (${props.payload.percentage.toFixed(1)}%)`,
                props.payload.field,
              ]}
            />
            <Legend
              wrapperStyle={{
                color: "hsl(var(--foreground))",
              }}
              formatter={(value, entry, index) => (
                <span style={{ color: "hsl(var(--foreground))" }}>{fields[index]?.field || value}</span>
              )}
            />
          </PieChart>
        </ResponsiveContainer>

        <div className="space-y-1">
          {fields.map((field, index) => (
            <div key={field.field} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                />
                <span>{field.field}</span>
              </div>
              <span className="text-muted-foreground">
                {field.count} ({field.percentage.toFixed(1)}%)
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
