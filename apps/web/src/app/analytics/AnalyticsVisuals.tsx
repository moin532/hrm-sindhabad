"use client";

import { useMemo, useState, useEffect } from "react";
import { ApexChart } from "@/components/charts/ApexChart";
import {
  areaFill,
  baseChartOptions,
  CHART_COLORS_HEX,
  formatSAR,
} from "@/lib/chartUtils";
import { EntityDataTable } from "@/components/ui/EntityDataTable";

export function fmtNum(v: unknown, kind: "number" | "pct" | "currency" = "number") {
  if (v == null || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  if (kind === "pct") return `${n.toFixed(1)}%`;
  if (kind === "currency") return formatSAR(n);
  return n.toLocaleString();
}

export function metricKind(key: string): "number" | "pct" | "currency" {
  const k = key.toLowerCase();
  if (k.includes("rate") || k.includes("pct") || k.includes("completion") || k.includes("progress"))
    return "pct";
  if (k.includes("gross") || k.includes("net") || k.includes("gosi") || k.includes("cost") || k.includes("pay"))
    return "currency";
  return "number";
}

export function KpiGrid({
  items,
}: {
  items: Array<{ label: string; value: unknown; kind?: "number" | "pct" | "currency" }>;
}) {
  if (!items.length) return null;

  const primary = items.slice(0, 2);
  const rest = items.slice(2);

  return (
    <div className="kpi-board">
      <div className="kpi-board__heroes">
        {primary.map((item) => {
          const kind = item.kind ?? "number";
          const raw = fmtNum(item.value, kind);
          const isPct = kind === "pct";
          return (
            <div key={item.label} className="kpi-hero">
              <p className="kpi-hero__label">{item.label}</p>
              <p className="kpi-hero__value">
                {isPct ? (
                  <>
                    <span className="kpi-hero__num">
                      {String(raw).replace(/%$/, "")}
                    </span>
                    <span className="kpi-hero__unit">%</span>
                  </>
                ) : (
                  <span className="kpi-hero__num">{raw}</span>
                )}
              </p>
            </div>
          );
        })}
      </div>
      {rest.length ? (
        <div className="kpi-board__strip" role="list">
          {rest.map((item) => (
            <div key={item.label} className="kpi-strip-item" role="listitem">
              <span className="kpi-strip-item__label">{item.label}</span>
              <span className="kpi-strip-item__value">
                {fmtNum(item.value, item.kind ?? "number")}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function EmptyAnalytics({ message }: { message?: string | null }) {
  return (
    <div className="hr-card flex min-h-[200px] items-center justify-center p-12 text-center text-sm text-[var(--text-taupe)]">
      {message || "No analytics data available for this period."}
    </div>
  );
}

export function LoadingAnalytics() {
  return (
    <div className="hr-card flex min-h-[140px] items-center justify-center p-10 text-sm text-[var(--text-muted)]">
      Loading analytics…
    </div>
  );
}

type SeriesPayload = {
  categories: string[];
  series: Array<{ name: string; data: Array<number | null> }>;
};

export function AnalyticsChart({
  title,
  type,
  payload,
  height = 340,
  currency = false,
}: {
  title: string;
  type: "line" | "bar" | "area" | "pie" | "donut";
  payload: SeriesPayload | null | undefined;
  height?: number;
  currency?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const categories = useMemo(
    () => payload?.categories ?? [],
    [payload?.categories],
  );
  const series = useMemo(() => payload?.series ?? [], [payload?.series]);
  const hasData =
    categories.length > 0 &&
    series.some((s) => s.data.some((v) => v != null && Number(v) !== 0));

  const chartType = type === "pie" ? "donut" : type;

  const options = useMemo(() => {
    const base = baseChartOptions("#17232B");
    if (chartType === "donut") {
      return {
        ...base,
        colors: CHART_COLORS_HEX,
        labels: categories,
        legend: {
          position: "bottom" as const,
          horizontalAlign: "center" as const,
          fontSize: "12px",
          labels: { colors: "#8B8175" },
        },
        stroke: {
          show: true,
          width: 3,
          colors: ["#FAF9F6"],
          lineCap: "round" as const,
        },
        fill: {
          type: "gradient",
          gradient: {
            shade: "light",
            type: "diagonal1",
            shadeIntensity: 0.4,
            opacityFrom: 1,
            opacityTo: 0.78,
            stops: [0, 50, 100],
          },
        },
        tooltip: {
          y: {
            formatter: (val: number) =>
              currency ? formatSAR(val) : val.toLocaleString(),
          },
        },
      };
    }
    return {
      ...base,
      colors: CHART_COLORS_HEX,
      chart: {
        ...base.chart,
        stacked: chartType === "bar" && series.length > 1,
      },
      stroke: {
        curve: "smooth" as const,
        width: chartType === "line" || chartType === "area" ? 2.5 : 0,
      },
      fill: chartType === "area" ? areaFill(0.32, 0.02) : base.fill,
      plotOptions:
        chartType === "bar"
          ? {
              bar: {
                borderRadius: 9,
                borderRadiusApplication: "end" as const,
                columnWidth: series.length > 1 ? "58%" : "42%",
              },
            }
          : base.plotOptions,
      xaxis: { ...base.xaxis, categories },
      yaxis: {
        ...base.yaxis,
        labels: {
          ...(base.yaxis as { labels?: object }).labels,
          formatter: (val: number) =>
            currency ? formatSAR(val) : Number(val).toLocaleString(),
        },
      },
      tooltip: {
        y: {
          formatter: (val: number) =>
            currency ? formatSAR(val) : val == null ? "—" : Number(val).toLocaleString(),
        },
      },
    };
  }, [categories, currency, series, chartType]);

  if (!payload || categories.length === 0) {
    return <EmptyAnalytics message="No chart data for the selected metrics." />;
  }

  return (
    <div className="chart-card">
      <div className="chart-card__title mb-5">{title}</div>
      {!hasData ? (
        <EmptyAnalytics message="No attendance data available for this period." />
      ) : mounted ? (
        <ApexChart
          type={chartType}
          height={height}
          width="100%"
          options={options as object}
          series={
            chartType === "donut"
              ? (series[0]?.data.map((v) => Number(v ?? 0)) ?? [])
              : series.map((s) => ({
                  name: s.name,
                  data: s.data.map((v) => (v == null ? 0 : Number(v))),
                }))
          }
        />
      ) : (
        <LoadingAnalytics />
      )}
    </div>
  );
}

export function ResultsTable({
  rows,
  emptyTitle = "No rows",
}: {
  rows: Array<Record<string, unknown>>;
  emptyTitle?: string;
}) {
  if (!rows.length) return <EmptyAnalytics message={emptyTitle} />;
  const keys = Object.keys(rows[0]);
  return (
    <EntityDataTable
      rowKey={(r) =>
        String(r.id ?? r.month ?? r.nameEn ?? r.status ?? JSON.stringify(r).slice(0, 40))
      }
      rows={rows}
      emptyTitle={emptyTitle}
      columns={keys.map((k) => ({
        key: k,
        header: humanizeKey(k),
        render: (row) => fmtNum(row[k], metricKind(k)),
      }))}
    />
  );
}

export function humanizeKey(key: string) {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}
