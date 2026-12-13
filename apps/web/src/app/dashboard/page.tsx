"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Flag,
  ShieldCheck,
  Users,
} from "lucide-react";
import { MetricCard } from "@/components/ui/MetricCard";
import { ApexChart } from "@/components/charts/ApexChart";
import { EmployeeHome } from "@/components/dashboard/EmployeeHome";
import { GahwaWelcomeCard } from "@/components/dashboard/GahwaWelcomeCard";
import { apiGet } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { audiencesForRole } from "@/config/nav";
import { areaFill, baseChartOptions, formatSAR, themeVar } from "@/lib/chartUtils";

type Overview = {
  metrics: {
    totalEmployees: number;
    activeEmployees: number;
    probationaryEmployees: number;
    saudiEmployees: number;
    nonSaudiEmployees: number;
    expatEmployees?: number;
    saudizationPct?: number;
    leavePending?: number;
    complianceOpen?: number;
    attendanceToday?: number;
    openTickets?: number;
  };
  departmentDistribution: Array<{
    departmentId: string | null;
    nameEn: string;
    nameAr: string;
    count: number;
    saudi?: number;
    expat?: number;
  }>;
};

type AnalyticsSeries = {
  monthLabels?: string[];
  monthlyPayrollCost?: number[];
  monthlyExpenses?: number[];
  monthlyHeadcount?: number[];
  kpis?: {
    monthlyPayrollCost?: number;
    expenseTotal?: number;
    openTickets?: number;
    pendingApprovals?: number;
    attendanceToday?: number;
  };
};

function CardShell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`hr-card p-7 sm:p-8 ${className}`.trim()}>
      {children}
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany, user, companies, can } = useAuthStore();
  const [data, setData] = useState<Overview | null>(null);
  const [series, setSeries] = useState<AnalyticsSeries | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const roleCode =
    companies.find((c) => c.id === activeCompany?.id)?.role ??
    (activeCompany as { role?: string } | null)?.role ??
    "";
  const audiences = audiencesForRole(roleCode);
  const isEmployeeHome =
    audiences.includes("employee") &&
    !audiences.includes("hr") &&
    !audiences.includes("admin") &&
    can("self_service.read") &&
    !can("employees.read");

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!accessToken || !activeCompany || isEmployeeHome) return;
    Promise.all([
      apiGet<Overview>("/dashboard/overview", accessToken, activeCompany.id),
      apiGet<AnalyticsSeries>("/analytics/overview", accessToken, activeCompany.id),
    ])
      .then(([overview, analytics]) => {
        setData(overview);
        setSeries(analytics);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"));
  }, [accessToken, activeCompany, isEmployeeHome]);

  const m = data?.metrics;
  const accent = themeVar("--chart-1", "#17232B");
  const months = series?.monthLabels ?? [];
  const displayName =
    (locale === "ar" ? user?.fullNameAr : user?.fullNameEn) ||
    user?.fullNameEn ||
    user?.email ||
    (locale === "ar" ? "المستخدم" : "User");
  const companyName =
    (locale === "ar" ? activeCompany?.nameAr : activeCompany?.nameEn) ||
    activeCompany?.nameEn ||
    (locale === "ar" ? "الشركة" : "Company");
  const base = useMemo(() => baseChartOptions(accent), []);

  const costOptions = useMemo(
    () => ({
      ...base,
      chart: { ...(base.chart as object), type: "area" as const },
      stroke: { curve: "smooth" as const, width: 2.75 },
      fill: areaFill(0.22, 0.02),
      colors: [themeVar("--chart-1", "#17232B"), themeVar("--gold-400", "#C6A15B")],
      legend: {
        position: "top" as const,
        horizontalAlign: "right" as const,
        fontSize: "12px",
        labels: { colors: "#84909A" },
      },
      xaxis: { ...(base.xaxis as object), categories: months },
      yaxis: {
        ...(base.yaxis as object),
        labels: {
          ...(base.yaxis as { labels?: object }).labels,
          formatter: (v: number) => `${Math.round(v / 1000)}k`,
        },
      },
      tooltip: {
        theme: "light" as const,
        y: { formatter: (v: number) => formatSAR(v) },
      },
    }),
    [base, months],
  );

  const headcountOptions = useMemo(
    () => ({
      ...base,
      chart: { ...(base.chart as object), type: "bar" as const },
      plotOptions: {
        bar: {
          columnWidth: "44%",
          borderRadius: 10,
          borderRadiusApplication: "end" as const,
        },
      },
      colors: [themeVar("--chart-1", "#17232B")],
      fill: { type: "solid", opacity: 1 },
      xaxis: { ...(base.xaxis as object), categories: months },
      legend: { show: false },
    }),
    [base, months],
  );

  const deptStages = (data?.departmentDistribution ?? []).slice(0, 4);

  if (isEmployeeHome) {
    return (
      <EmployeeHome
        locale={locale}
        displayName={displayName}
        companyName={companyName}
      />
    );
  }

  return (
    <div className="relative z-0 page-stack-loose">
      {error ? (
        <div className="hr-card p-5 text-[13px] text-[#D21F1F]">{error}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          title={locale === "ar" ? "إجمالي الموظفين" : "Total employees"}
          value={m?.totalEmployees ?? "—"}
          icon={Users}
          onClick={() => router.push("/employees")}
        />
        <MetricCard
          title={locale === "ar" ? "سعودي" : "Saudi"}
          value={m?.saudiEmployees ?? "—"}
          icon={Flag}
          onClick={() => router.push("/employees?workforceType=SAUDI")}
        />
        <MetricCard
          title={locale === "ar" ? "وافد" : "Expat"}
          value={m?.expatEmployees ?? m?.nonSaudiEmployees ?? "—"}
          icon={Flag}
          onClick={() => router.push("/employees?workforceType=EXPAT")}
        />
        <MetricCard
          title={locale === "ar" ? "إجازات معلّقة" : "Leave pending"}
          value={m?.leavePending ?? "—"}
          icon={CalendarDays}
          onClick={() => router.push("/leave?status=PENDING")}
        />
        <MetricCard
          title={locale === "ar" ? "الامتثال" : "Compliance"}
          value={m?.complianceOpen ?? "—"}
          icon={ShieldCheck}
          onClick={() => router.push("/compliance")}
        />
      </div>

      <div className="dash-overview grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <div className="dash-overview__cell min-h-[220px] lg:col-span-5">
          <GahwaWelcomeCard
            displayName={displayName}
            companyName={companyName}
            totalEmployees={m?.totalEmployees ?? "—"}
            saudizationPct={m?.saudizationPct ?? 0}
            variant="night"
          />
        </div>

        <div className="dash-overview__cell dash-panel flex min-h-[220px] flex-col overflow-hidden lg:col-span-4">
          <p className="dash-panel__eyebrow">
            {locale === "ar" ? "لمحة سريعة" : "Snapshot"}
          </p>
          <div className="mt-5 flex flex-1 flex-col justify-between">
            {[
              {
                label: locale === "ar" ? "تكلفة رواتب الشهر" : "Payroll cost (month)",
                value: formatSAR(series?.kpis?.monthlyPayrollCost ?? 0),
              },
              {
                label: locale === "ar" ? "تذاكر مفتوحة" : "Open tickets",
                value: String(m?.openTickets ?? series?.kpis?.openTickets ?? 0),
              },
              {
                label: locale === "ar" ? "الحضور اليوم" : "Attendance today",
                value: `${m?.attendanceToday ?? series?.kpis?.attendanceToday ?? 0} / ${m?.totalEmployees ?? "—"}`,
              },
              {
                label: locale === "ar" ? "موافقات معلّقة" : "Pending approvals",
                value: String(m?.leavePending ?? series?.kpis?.pendingApprovals ?? 0),
              },
            ].map((row) => (
              <div key={row.label} className="dash-snap-row">
                <span className="dash-snap-row__label">{row.label}</span>
                <span className="dash-snap-row__value">{row.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="dash-overview__cell dash-panel flex min-h-[220px] flex-col overflow-hidden lg:col-span-3">
          <p className="dash-panel__eyebrow">
            {locale === "ar" ? "سعودي / وافد" : "Saudi / Expat"}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => router.push("/employees?workforceType=SAUDI")}
              className="dash-split-tile"
            >
              <p className="dash-split-tile__label">
                {locale === "ar" ? "سعودي" : "Saudi"}
              </p>
              <p className="dash-split-tile__value">
                {m?.saudiEmployees ?? "—"}
              </p>
            </button>
            <button
              type="button"
              onClick={() => router.push("/employees?workforceType=EXPAT")}
              className="dash-split-tile"
            >
              <p className="dash-split-tile__label">
                {locale === "ar" ? "وافد" : "Expat"}
              </p>
              <p className="dash-split-tile__value">
                {m?.expatEmployees ?? m?.nonSaudiEmployees ?? "—"}
              </p>
            </button>
          </div>

          <div className="mt-auto pt-5">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <span className="text-[13px] text-[var(--text-muted)]">
                {locale === "ar" ? "السعودة" : "Saudization"}
              </span>
              <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#071D27]">
                {m?.saudizationPct ?? 0}%
              </span>
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--gold-muted)]">
              <div
                className="h-full rounded-full bg-[var(--charcoal)] transition-[width] duration-500 ease-out"
                style={{
                  width: `${Math.min(100, Math.max(0, Number(m?.saudizationPct ?? 0)))}%`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-y-0 end-0 w-1 rounded-full bg-[var(--gold)]"
                style={{
                  insetInlineStart: `calc(${Math.min(100, Math.max(0, Number(m?.saudizationPct ?? 0)))}% - 2px)`,
                }}
              />
            </div>
            <button
              type="button"
              className="dash-panel__link mt-3"
              onClick={() => router.push("/analytics")}
            >
              {locale === "ar" ? "عرض التحليلات" : "View analytics"}
              <ArrowRight size={12} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <CardShell className="flex min-h-[400px] flex-col">
          <div className="mb-6 shrink-0">
            <h3 className="section-title">
              {locale === "ar" ? "الرواتب والمصروفات" : "Payroll & expenses"}
            </h3>
            <p className="section-subtitle">
              {locale === "ar" ? "آخر 12 شهراً · بيانات حية" : "Last 12 months · live SAR"}
            </p>
          </div>
          <div className="relative w-full flex-1" style={{ minHeight: 300 }}>
            {mounted ? (
              <ApexChart
                type="area"
                height={300}
                width="100%"
                options={costOptions}
                series={[
                  { name: "Payroll", data: series?.monthlyPayrollCost ?? [] },
                  { name: "Expenses", data: series?.monthlyExpenses ?? [] },
                ]}
              />
            ) : (
              <div className="flex h-[300px] items-center justify-center text-xs text-[#071D27]/35">
                Loading chart…
              </div>
            )}
          </div>
        </CardShell>

        <CardShell className="flex min-h-[400px] flex-col">
          <div className="mb-6 shrink-0">
            <h3 className="section-title">
              {locale === "ar" ? "اتجاه القوى العاملة" : "Headcount trend"}
            </h3>
            <p className="section-subtitle">
              {locale === "ar" ? "نمو تراكمي حي" : "Live cumulative headcount"}
            </p>
          </div>
          <div className="relative w-full flex-1" style={{ minHeight: 300 }}>
            {mounted ? (
              <ApexChart
                type="bar"
                height={300}
                width="100%"
                options={headcountOptions}
                series={[{ name: "Headcount", data: series?.monthlyHeadcount ?? [] }]}
              />
            ) : (
              <div className="flex h-[300px] items-center justify-center text-xs text-[#071D27]/35">
                Loading chart…
              </div>
            )}
          </div>
        </CardShell>
      </div>

      <CardShell>
        <h3 className="section-title">
          {locale === "ar" ? "التوزيع حسب القسم" : "Department distribution"}
        </h3>
        <p className="section-subtitle mb-8">
          {locale === "ar"
            ? "سعودي / وافد لكل قسم"
            : "Saudi / Expat headcount per department"}
        </p>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {deptStages.map((item) => (
            <div
              key={`${item.departmentId}-${item.nameEn}`}
              className="flex flex-col items-center rounded-2xl bg-[var(--surface-mist)] px-4 py-5"
            >
              <p className="text-[12px] font-medium text-[var(--text-taupe)]">
                {locale === "ar" ? item.nameAr : item.nameEn}
              </p>
              <p className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#071D27]">
                {item.count}
              </p>
              <p className="mt-1.5 text-[11px] text-[var(--text-taupe)]">
                <span className="text-[var(--semantic-success)]">{item.saudi ?? 0} Saudi</span>
                {" · "}
                <span>{item.expat ?? 0} Expat</span>
              </p>
              <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-[#071D27]/08">
                <div
                  className="h-full rounded-full bg-[#071D27]"
                  style={{
                    width: `${item.count ? ((item.saudi ?? 0) / item.count) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          ))}
          {!deptStages.length ? (
            <p className="col-span-full text-[13px] text-[var(--text-muted)]">
              {locale === "ar" ? "لا توجد بيانات بعد" : "No department data yet"}
            </p>
          ) : null}
        </div>
      </CardShell>
    </div>
  );
}
