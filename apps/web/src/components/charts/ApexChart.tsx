"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { baseChartOptions } from "@/lib/chartUtils";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

type Props = ComponentProps<typeof ReactApexChart>;

function deepMerge(
  base: Record<string, unknown>,
  override?: Record<string, unknown> | object,
): Record<string, unknown> {
  if (!override) return base;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override as Record<string, unknown>)) {
    const prev = out[key];
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      prev &&
      typeof prev === "object" &&
      !Array.isArray(prev)
    ) {
      out[key] = deepMerge(
        prev as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Apex wrapper that always starts from the shared premium theme,
 * then deep-merges page-level option overrides.
 */
export function ApexChart({ options, ...rest }: Props) {
  const merged = deepMerge(
    baseChartOptions() as Record<string, unknown>,
    (options ?? {}) as Record<string, unknown>,
  );
  return <ReactApexChart {...rest} options={merged as Props["options"]} />;
}
