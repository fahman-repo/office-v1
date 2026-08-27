"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatCurrency } from "@/lib/format";

const chartConfig = {
  revenue: {
    label: "Revenue",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

type RevenueChartProps = {
  data: Array<{ month: string; revenue: number }>;
};

export function RevenueChart({ data }: RevenueChartProps) {
  const total = data.reduce((sum, d) => sum + d.revenue, 0);
  const peak = data.reduce(
    (best, d) => (d.revenue > best.revenue ? d : best),
    data[0] ?? { month: "—", revenue: 0 },
  );
  const summaryId = "revenue-chart-summary";
  const titleId = "revenue-chart-title";

  return (
    <Card aria-labelledby={titleId} aria-describedby={summaryId}>
      <CardHeader>
        <CardTitle id={titleId}>Revenue</CardTitle>
        <CardDescription>
          Monthly recurring revenue for the last 12 months
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p id={summaryId} className="sr-only">
          Revenue totals {formatCurrency(total)} across the last 12 months.
          Peak month is {peak.month} at {formatCurrency(peak.revenue)}.
        </p>
        <ChartContainer
          config={chartConfig}
          className="aspect-auto min-h-[260px] w-full"
          role="img"
          aria-label={`Area chart of monthly revenue. Total ${formatCurrency(
            total,
          )}, peak ${peak.month} at ${formatCurrency(peak.revenue)}.`}
        >
          <AreaChart data={data} margin={{ left: 12, right: 12 }}>
            <defs>
              <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--color-revenue)"
                  stopOpacity={0.3}
                />
                <stop
                  offset="100%"
                  stopColor="var(--color-revenue)"
                  stopOpacity={0.05}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              fontSize={12}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              fontSize={12}
              tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  indicator="line"
                  formatter={(value) => formatCurrency(value as number)}
                />
              }
            />
            <Area
              dataKey="revenue"
              type="monotone"
              stroke="var(--color-revenue)"
              strokeWidth={2}
              fill="url(#fillRevenue)"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
