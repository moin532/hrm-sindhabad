"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS_HEX } from "@/lib/chartUtils";

type Point = { name: string; value: number };

export function SimpleBarChart({ data }: { data: Point[] }) {
  return (
    <div className="h-72 w-full px-1 pt-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          barCategoryGap="28%"
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="0"
            vertical={false}
            stroke="rgba(23,35,43,0.11)"
          />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "#4A453F", fontWeight: 600 }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "#4A453F", fontWeight: 600 }}
            allowDecimals={false}
            width={36}
          />
          <Tooltip
            cursor={{ fill: "rgba(23,35,43,0.04)" }}
            contentStyle={{
              borderRadius: 14,
              border: "1px solid var(--border-subtle)",
              boxShadow: "var(--shadow-elevated)",
              fontSize: 12,
              padding: "10px 12px",
              background: "#fff",
              color: "#17232B",
            }}
          />
          <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={44}>
            {data.map((_, i) => (
              <Cell
                key={`bar-${i}`}
                fill={CHART_COLORS_HEX[i % CHART_COLORS_HEX.length]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
