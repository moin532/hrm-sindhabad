"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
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
          <defs>
            <linearGradient id="luxBarFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_COLORS_HEX[0]} stopOpacity={1} />
              <stop offset="100%" stopColor={CHART_COLORS_HEX[1]} stopOpacity={0.85} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="0"
            vertical={false}
            stroke="rgba(23,35,43,0.06)"
          />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "#8B8175", fontWeight: 500 }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "#8B8175", fontWeight: 500 }}
            allowDecimals={false}
            width={36}
          />
          <Tooltip
            cursor={{ fill: "rgba(23,35,43,0.03)" }}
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
          <Bar
            dataKey="value"
            fill="url(#luxBarFill)"
            radius={[9, 9, 0, 0]}
            maxBarSize={42}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
