/** Shared luxury Apex chart theme — charcoal · gold · warm neutrals. */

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

/** Resolved hex for libraries that cannot read CSS variables at paint time */
export const CHART_COLORS_HEX = [
  "#17232B",
  "#C6A15B",
  "#9A7B4F",
  "#D8BD86",
  "#8B8175",
  "#6E7A84",
  "#6F8F78",
  "#A45A4A",
];

export const CHART_STATUS = {
  present: "#6F8F78",
  absent: "#A45A4A",
  leave: "#C6A15B",
  remote: "#6E7A84",
  late: "#B8924A",
  neutral: "#8B8175",
} as const;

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

export function baseChartOptions(accent = "#17232B"): ApexBase {
  const reduce = prefersReducedMotion();
  return {
    chart: {
      toolbar: { show: false },
      background: "transparent",
      zoom: { enabled: false },
      fontFamily: "inherit",
      foreColor: "#8B8175",
      animations: {
        enabled: !reduce,
        easing: "easeinout",
        speed: 720,
        animateGradually: { enabled: !reduce, delay: 70 },
        dynamicAnimation: { enabled: !reduce, speed: 280 },
      },
      dropShadow: {
        enabled: true,
        top: 6,
        left: 0,
        blur: 10,
        opacity: 0.08,
        color: "#17232B",
      },
    },
    colors: [accent, ...CHART_COLORS_HEX.filter((c) => c !== accent)],
    dataLabels: { enabled: false },
    stroke: {
      curve: "smooth",
      width: 2.5,
      lineCap: "round",
      colors: undefined,
    },
    grid: {
      borderColor: "rgba(23,35,43,0.06)",
      strokeDashArray: 0,
      padding: { left: 8, right: 8, top: 8, bottom: 0 },
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
    },
    states: {
      hover: { filter: { type: "lighten", value: 0.06 } },
      active: { filter: { type: "none" } },
    },
    fill: {
      type: "gradient",
      gradient: {
        shade: "light",
        type: "vertical",
        shadeIntensity: 0.35,
        gradientToColors: undefined,
        inverseColors: false,
        opacityFrom: 0.95,
        opacityTo: 0.72,
        stops: [0, 55, 100],
      },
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
      fontWeight: 500,
      markers: { width: 8, height: 8, radius: 8 },
      itemMargin: { horizontal: 12, vertical: 0 },
      labels: { colors: "#8B8175" },
    },
    xaxis: {
      labels: {
        style: { colors: "#8B8175", fontSize: "11px", fontWeight: 500 },
        offsetY: 2,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      crosshairs: {
        show: true,
        stroke: { color: "rgba(23,35,43,0.12)", width: 1, dashArray: 0 },
      },
      tooltip: { enabled: false },
    },
    yaxis: {
      labels: {
        style: { colors: "#8B8175", fontSize: "11px", fontWeight: 500 },
        offsetX: -4,
      },
    },
    plotOptions: {
      bar: {
        borderRadius: 9,
        borderRadiusApplication: "end",
        columnWidth: "46%",
        dataLabels: { position: "top" },
      },
      pie: {
        expandOnClick: true,
        customScale: 0.96,
        offsetY: 4,
        dataLabels: { offset: 0 },
        donut: {
          size: "74%",
          background: "transparent",
          labels: {
            show: true,
            name: {
              show: true,
              fontSize: "12px",
              fontWeight: 500,
              color: "#8B8175",
              offsetY: -2,
            },
            value: {
              show: true,
              fontSize: "22px",
              fontWeight: 600,
              color: "#17232B",
              offsetY: 4,
            },
            total: {
              show: true,
              label: "Total",
              fontSize: "11px",
              fontWeight: 600,
              color: "#8B8175",
            },
          },
        },
      },
    },
  };
}

/** Soft area fill — champagne gold wash */
export function areaFill(opacityFrom = 0.32, opacityTo = 0.02) {
  return {
    type: "gradient",
    gradient: {
      shadeIntensity: 0.85,
      type: "vertical",
      gradientToColors: ["#F5EDD9"],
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
    ...overrides,
  };
}
