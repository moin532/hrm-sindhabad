/** Shared luxury Apex chart theme — charcoal · olive · gold. */

export const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
];

/** Read a theme CSS variable as a resolved color (falls back during SSR). */
export function themeVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** Resolved hex for libraries that cannot read CSS variables at paint time (follows admin theme) */
export function chartColorsHex(): string[] {
  return [
    themeVar("--chart-1", "#17232B"), // charcoal / forest
    themeVar("--chart-2", "#707A45"), // olive-500
    themeVar("--chart-3", "#D8BD86"), // sand accent
    themeVar("--chart-4", "#C6A15B"), // accent
    themeVar("--chart-5", "#B5BB8E"), // olive-300
    themeVar("--chart-6", "#8B8175"), // taupe
    themeVar("--chart-7", "#9A7B4F"), // bronze / deep accent
    themeVar("--chart-8", "#A45A4A"), // brick
  ];
}

export function chartStatus() {
  return {
    present: themeVar("--semantic-success", "#707A45"),
    absent: themeVar("--semantic-danger", "#A45A4A"),
    leave: themeVar("--chart-leave", "#C6A15B"),
    remote: "#6E7A84",
    late: themeVar("--chart-late", "#B8924A"),
    neutral: "#8B8175",
  };
}

export function formatSAR(value: number) {
  return new Intl.NumberFormat("en-SA", {
    style: "currency",
    currency: "SAR",
    maximumFractionDigits: 0,
  }).format(value);
}

type ApexBase = Record<string, unknown>;

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function baseChartOptions(accent: string = themeVar("--chart-1", "#17232B")): ApexBase {
  const reduce = prefersReducedMotion();
  return {
    chart: {
      toolbar: { show: false },
      background: "transparent",
      zoom: { enabled: false },
      fontFamily: "inherit",
      foreColor: "#4A453F",
      animations: {
        enabled: !reduce,
        easing: "easeinout",
        speed: 720,
        animateGradually: { enabled: !reduce, delay: 70 },
        dynamicAnimation: { enabled: !reduce, speed: 280 },
      },
      dropShadow: {
        enabled: true,
        top: 4,
        left: 0,
        blur: 8,
        opacity: 0.14,
        color: themeVar("--chart-1", "#17232B"),
      },
    },
    colors: [accent, ...chartColorsHex().filter((c) => c !== accent)],
    dataLabels: { enabled: false },
    stroke: {
      curve: "smooth",
      width: 3,
      lineCap: "round",
      colors: undefined,
    },
    grid: {
      borderColor: "rgba(23,35,43,0.11)",
      strokeDashArray: 0,
      padding: { left: 8, right: 8, top: 8, bottom: 0 },
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
    },
    states: {
      hover: { filter: { type: "darken", value: 0.08 } },
      active: { filter: { type: "none" } },
    },
    /* Solid fills by default — bars/donuts stay bold; area charts override via areaFill() */
    fill: {
      type: "solid",
      opacity: 1,
    },
    markers: {
      size: 0,
      strokeWidth: 0,
      hover: { size: 5, sizeOffset: 2 },
    },
    tooltip: {
      theme: "light",
      style: { fontSize: "12px" },
      fillSeriesColor: false,
      marker: { show: true },
      cssClass: "lux-chart-tooltip",
    },
    legend: {
      position: "top",
      horizontalAlign: "right",
      fontSize: "12px",
      fontWeight: 600,
      markers: { width: 9, height: 9, radius: 9 },
      itemMargin: { horizontal: 12, vertical: 0 },
      labels: { colors: "#4A453F" },
    },
    xaxis: {
      labels: {
        style: { colors: "#4A453F", fontSize: "11px", fontWeight: 600 },
        offsetY: 2,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      crosshairs: {
        show: true,
        stroke: { color: "rgba(23,35,43,0.18)", width: 1, dashArray: 0 },
      },
      tooltip: { enabled: false },
    },
    yaxis: {
      labels: {
        style: { colors: "#4A453F", fontSize: "11px", fontWeight: 600 },
        offsetX: -4,
      },
    },
    plotOptions: {
      bar: {
        borderRadius: 8,
        borderRadiusApplication: "end",
        columnWidth: "48%",
        dataLabels: { position: "top" },
      },
      pie: {
        expandOnClick: true,
        customScale: 0.96,
        offsetY: 4,
        dataLabels: { offset: 0 },
        donut: {
          size: "72%",
          background: "transparent",
          labels: {
            show: true,
            name: {
              show: true,
              fontSize: "12px",
              fontWeight: 600,
              color: "#4A453F",
              offsetY: -2,
            },
            value: {
              show: true,
              fontSize: "22px",
              fontWeight: 600,
              color: themeVar("--chart-1", "#17232B"),
              offsetY: 4,
            },
            total: {
              show: true,
              label: "Total",
              fontSize: "11px",
              fontWeight: 600,
              color: "#4A453F",
            },
          },
        },
      },
    },
  };
}

/** Soft area fill — champagne gold wash (area charts only) */
export function areaFill(opacityFrom = 0.42, opacityTo = 0.06) {
  return {
    type: "gradient",
    gradient: {
      shadeIntensity: 0.85,
      type: "vertical",
      gradientToColors: [themeVar("--gold-100", "#F5EDD9")],
      opacityFrom,
      opacityTo,
      stops: [0, 88, 100],
    },
  };
}

/** Force pie → donut with segment gaps via stroke */
export function donutOptions(overrides: ApexBase = {}): ApexBase {
  return {
    ...baseChartOptions(),
    chart: {
      ...(baseChartOptions().chart as object),
      type: "donut",
    },
    stroke: {
      show: true,
      width: 3,
      colors: ["#FAF9F6"],
      lineCap: "round",
    },
    fill: {
      type: "solid",
      opacity: 1,
    },
    ...overrides,
  };
}
