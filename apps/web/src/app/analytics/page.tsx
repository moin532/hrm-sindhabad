"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  BarChart3,
  Brain,
  Briefcase,
  FileText,
  GraduationCap,
  Heart,
  LineChart,
  Settings2,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { PageHero } from "@/components/ui/PageHero";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiDelete, apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";
import {
  AnalyticsChart,
  EmptyAnalytics,
  KpiGrid,
  LoadingAnalytics,
  ResultsTable,
  humanizeKey,
  metricKind,
} from "./AnalyticsVisuals";

const TABS = [
  "executive",
  "workforce",
  "payroll",
  "performance",
  "learning",
  "engagement",
  "recruitment",
  "forecasting",
  "ai-insights",
  "reports",
  "report-builder",
  "settings",
] as const;

const ICON = { size: 15, strokeWidth: 1.7 } as const;

const TAB_META: Record<
  (typeof TABS)[number],
  { label: string; icon: ReactNode }
> = {
  executive: { label: "Executive", icon: <BarChart3 {...ICON} /> },
  workforce: { label: "Workforce", icon: <Users {...ICON} /> },
  payroll: { label: "Payroll", icon: <Wallet {...ICON} /> },
  performance: { label: "Performance", icon: <TrendingUp {...ICON} /> },
  learning: { label: "Learning", icon: <GraduationCap {...ICON} /> },
  engagement: { label: "Engagement", icon: <Heart {...ICON} /> },
  recruitment: { label: "Recruitment", icon: <Briefcase {...ICON} /> },
  forecasting: { label: "Forecasting", icon: <LineChart {...ICON} /> },
  "ai-insights": { label: "AI Insights", icon: <Brain {...ICON} /> },
  reports: { label: "Reports", icon: <FileText {...ICON} /> },
  "report-builder": { label: "Report Builder", icon: <Wrench {...ICON} /> },
  settings: { label: "Settings", icon: <Settings2 {...ICON} /> },
};

const CHART_OPTIONS = [
  { value: "KPI", label: "KPI cards" },
  { value: "LINE", label: "Line chart" },
  { value: "BAR", label: "Bar chart" },
  { value: "STACKED_BAR", label: "Stacked bar" },
  { value: "AREA", label: "Area chart" },
  { value: "PIE", label: "Pie chart" },
  { value: "DONUT", label: "Donut chart" },
  { value: "TREND", label: "Trend chart" },
  { value: "TABLE", label: "Data table" },
] as const;

type ReportRunResult = {
  dataset: string;
  metrics: string[];
  deniedMetrics?: string[];
  chartType: string;
  row: Record<string, unknown>;
  kpis: Record<string, unknown>;
  series: {
    categories: string[];
    series: Array<{ name: string; data: Array<number | null> }>;
  };
  table: Array<Record<string, unknown>>;
  empty?: boolean;
  emptyMessage?: string | null;
  sourcePeriod?: { from?: string; to?: string } | null;
  dataQuality?: string;
  note?: string | null;
};

function chartTypeToApex(t: string): "line" | "bar" | "area" | "pie" | "donut" {
  switch (t) {
    case "LINE":
    case "TREND":
      return "line";
    case "AREA":
      return "area";
    case "PIE":
      return "pie";
    case "DONUT":
      return "donut";
    default:
      return "bar";
  }
}

export default function AnalyticsHubPage() {
  const ar = useLocaleStore((s) => s.locale) === "ar";
  const { accessToken, can } = useAuthStore();
  const [tab, setTab] = useState<(typeof TABS)[number]>("executive");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [aiQ, setAiQ] = useState(
    "Summarize workforce headcount and attendance for this period.",
  );
  const [aiReply, setAiReply] = useState<{
    reply: string;
    aiGenerated: boolean;
    provider: string;
    limitations?: string;
  } | null>(null);
  const [builder, setBuilder] = useState({
    code: "ATT-TREND",
    nameEn: "Attendance trend",
    dataset: "WORKFORCE",
    metrics: ["presentDays", "absentDays", "attendanceRate"] as string[],
    chartType: "BAR",
    from: "",
    to: "",
  });
  const [runResult, setRunResult] = useState<ReportRunResult | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q && (TABS as readonly string[]).includes(q)) {
      setTab(q as (typeof TABS)[number]);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    window.history.replaceState({}, "", url.toString());
  }, [tab]);

  const { data: executive, reload: reloadExec, companyId, error: execErr, loading: execLoading } =
    useCompanyApi<Record<string, unknown>>("/analytics/executive");
  const { data: workforce, loading: wfLoading, error: wfErr } =
    useCompanyApi<Record<string, unknown>>(
      tab === "workforce" ? "/analytics/workforce" : null,
    );
  const { data: payroll, error: payErr, loading: payLoading } =
    useCompanyApi<Record<string, unknown>>(
      tab === "payroll" ? "/analytics/payroll" : null,
    );
  const { data: performance, error: perfErr, loading: perfLoading } =
    useCompanyApi<Record<string, unknown>>(
      tab === "performance" ? "/analytics/performance" : null,
    );
  const { data: learning, error: learnErr, loading: learnLoading } =
    useCompanyApi<Record<string, unknown>>(
      tab === "learning" ? "/analytics/learning" : null,
    );
  const { data: engagement, loading: engLoading } = useCompanyApi<
    Record<string, unknown>
  >(tab === "engagement" ? "/analytics/engagement" : null);
  const { data: recruitment, error: recErr, loading: recLoading } =
    useCompanyApi<Record<string, unknown>>(
      tab === "recruitment" ? "/analytics/recruitment" : null,
    );
  const { data: forecast, loading: fcLoading } = useCompanyApi<
    Record<string, unknown>
  >(tab === "forecasting" ? "/analytics/forecasting" : null);
  const { data: insights, reload: reloadInsights } = useCompanyApi<
    Array<{
      id: string;
  title: string;
      body: string;
      severity: string;
      status: string;
      isAiGenerated: boolean;
      category: string;
    }>
  >(tab === "ai-insights" ? "/analytics/insights" : null);
  const { data: templates } = useCompanyApi<
    Array<{
      dataset: string;
      fields: Array<{ key: string; label: string; accessible: boolean }>;
    }>
  >(
    tab === "report-builder" || tab === "reports"
      ? "/analytics/reports/templates"
      : null,
  );
  const { data: saved, reload: reloadSaved } = useCompanyApi<
    Array<{
      id: string;
      code: string;
      nameEn: string;
      dataset: string;
      metrics: string[];
      chartType?: string;
    }>
  >(
    tab === "reports" || tab === "report-builder"
      ? "/analytics/reports/saved"
      : null,
  );
  const { data: settings } = useCompanyApi<{
    ai: { configured: boolean; provider: string; model: string | null };
    note: string;
    datasets?: string[];
  }>(tab === "settings" || tab === "ai-insights" ? "/analytics/settings" : null);

  const { data: legacy } = useCompanyApi<{
    employees: number;
    saudi: number;
    expat: number;
  }>("/analytics/overview");

  const activeTemplate = useMemo(
    () => templates?.find((t) => t.dataset === builder.dataset),
    [templates, builder.dataset],
  );

  async function post(path: string, body?: unknown) {
    if (!accessToken || !companyId) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiPost(path, accessToken, body ?? {}, companyId);
      setMsg("Saved");
      reloadExec();
      reloadInsights();
      reloadSaved();
      return res;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function runReport() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiPost<ReportRunResult>(
        "/analytics/reports/run",
        accessToken,
        {
          dataset: builder.dataset,
          metrics: builder.metrics,
          chartType: builder.chartType,
          from: builder.from || undefined,
          to: builder.to || undefined,
        },
        companyId,
      );
      setRunResult(res);
      setMsg(
        res.empty
          ? res.emptyMessage || "No data for this period."
          : `Report ready · ${res.dataQuality ?? "LIVE"}`,
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to run report");
      setRunResult(null);
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      const res = await apiPost<{
        filename: string;
        mimeType: string;
        content: string;
      }>(
        "/analytics/reports/export",
        accessToken,
        {
          dataset: builder.dataset,
          metrics: builder.metrics,
          chartType: builder.chartType,
          from: builder.from || undefined,
          to: builder.to || undefined,
          code: builder.code,
        },
        companyId,
      );
      const blob = new Blob([res.content], { type: res.mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
      setMsg(`Exported ${res.filename}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  const kpis = (executive?.kpis ?? {}) as Record<string, number | null>;
  const payrollCost = executive?.payrollCost as
    | { gross?: number; net?: number; costPerEmployee?: number | null; note?: string }
    | undefined;
  const wfSummary = (workforce?.summary ?? {}) as Record<string, unknown>;
  const attendanceTrend = (workforce?.attendanceTrend ?? []) as Array<{
    month: string;
    present: number;
    absent: number;
    leave?: number;
    late?: number;
    total: number;
    rate: number | null;
  }>;
  const overtimeTrend = (workforce?.overtimeTrend ?? []) as Array<{
    month: string;
    hours: number;
  }>;

  return (
    <div className="page-stack">
      <PageHero
        title={ar ? "تحليلات الموارد البشرية" : "HR Analytics & Intelligence"}
        subtitle={
          ar
            ? "مؤشرات حية من وحدات القوى العاملة والرواتب والأداء والتعلم والمشاركة — دون بيانات وهمية."
            : "Live KPIs from workforce, payroll, performance, learning, and engagement — no fabricated stats."
        }
        stickyCondense={false}
        links={[
          {
            label: ar ? "التقارير التشغيلية" : "Operational reports",
            href: "/reports",
          },
        ]}
      />

      {msg && (
        <div className="hr-card px-5 py-3.5 text-sm text-[var(--text-taupe)]">
          {msg}
        </div>
      )}
      {execErr && (
        <div className="hr-card border-[#D21F1F]/20 px-5 py-3.5 text-sm text-[#D21F1F]">
          {execErr}
        </div>
      )}

      <FolderTabs
        layoutGroup="analytics-hub"
        value={tab}
        onChange={(id) => setTab(id as (typeof TABS)[number])}
        tabs={TABS.map((t) => ({
          id: t,
          label: TAB_META[t].label,
          icon: TAB_META[t].icon,
        }))}
      >
      {tab === "executive" && (
        <div className="page-stack">
          {execLoading && !executive ? (
            <LoadingAnalytics />
          ) : (
            <>
              <KpiGrid
                items={[
                  { label: "Total employees", value: kpis.totalEmployees },
                  { label: "Active", value: kpis.activeEmployees },
                  { label: "New hires", value: kpis.newHires },
                  { label: "Exits", value: kpis.exits },
                  { label: "Attrition %", value: kpis.attritionRate, kind: "pct" },
                  { label: "Attendance %", value: kpis.attendanceRate, kind: "pct" },
                  { label: "Absence %", value: kpis.absenteeismRate, kind: "pct" },
                  {
                    label: "Present days",
                    value: kpis.attendancePresentDays,
                  },
                  { label: "Absent days", value: kpis.attendanceAbsentDays },
                  { label: "Late days", value: kpis.attendanceLateDays },
                  { label: "Leave approved", value: kpis.leaveApprovedInPeriod },
                  {
                    label: "Growth vs prior HC %",
                    value: kpis.growthVsPrevHeadcount,
                    kind: "pct",
                  },
                ]}
              />
              {payrollCost ? (
                <KpiGrid
                  items={[
                    { label: "Payroll gross", value: payrollCost.gross, kind: "currency" },
                    { label: "Payroll net", value: payrollCost.net, kind: "currency" },
                    {
                      label: "Cost / employee",
                      value: payrollCost.costPerEmployee,
                      kind: "currency",
                    },
                  ]}
                />
              ) : (
                <div className="text-xs opacity-60">
                  Payroll KPIs hidden without payroll.read
                </div>
              )}
              <AnalyticsChart
                title="Headcount by department"
                type="bar"
                payload={{
                  categories: (
                    (executive?.departmentHeadcount as Array<{
                      nameEn: string;
                      count: number;
                    }>) ?? []
                  ).map((d) => d.nameEn),
                  series: [
                    {
                      name: "Headcount",
                      data: (
                        (executive?.departmentHeadcount as Array<{
                          count: number;
                        }>) ?? []
                      ).map((d) => d.count),
                    },
                  ],
                }}
              />
              <div className="text-xs opacity-60">
                Legacy overview headcount: {legacy?.employees ?? "—"} (Saudi{" "}
                {legacy?.saudi ?? "—"} / Expat {legacy?.expat ?? "—"}) ·{" "}
                {String(executive?.dataQuality ?? "")}
              </div>
            </>
          )}
        </div>
      )}

      {tab === "workforce" && (
        <div className="page-stack">
          {wfErr && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
              {wfErr}
      </div>
          )}
          {wfLoading && !workforce ? (
            <LoadingAnalytics />
          ) : wfSummary.empty ? (
            <EmptyAnalytics message={String(wfSummary.emptyMessage ?? "")} />
          ) : (
            <>
              <KpiGrid
                items={[
                  { label: "Present days", value: wfSummary.presentDays },
                  { label: "Absent days", value: wfSummary.absentDays },
                  { label: "Leave days", value: wfSummary.leaveDays },
                  { label: "Late arrivals", value: wfSummary.lateDays },
                  { label: "Remote / WFH", value: wfSummary.remoteDays },
                  { label: "Logged days", value: wfSummary.loggedDays },
                  {
                    label: "Attendance rate",
                    value: wfSummary.attendanceRate,
                    kind: "pct",
                  },
                  {
                    label: "Absence rate",
                    value: wfSummary.absenceRate,
                    kind: "pct",
                  },
                ]}
              />
              <AnalyticsChart
                title="Monthly attendance trend"
                type="bar"
                payload={{
                  categories: attendanceTrend
                    .filter((r) => r.total > 0)
                    .map((r) => r.month),
                  series: [
                    {
                      name: "Present",
                      data: attendanceTrend
                        .filter((r) => r.total > 0)
                        .map((r) => r.present),
                    },
                    {
                      name: "Absent",
                      data: attendanceTrend
                        .filter((r) => r.total > 0)
                        .map((r) => r.absent),
                    },
                    {
                      name: "Leave",
                      data: attendanceTrend
                        .filter((r) => r.total > 0)
                        .map((r) => r.leave ?? 0),
                    },
                  ],
                }}
              />
              <AnalyticsChart
                title="Attendance rate %"
                type="line"
                payload={{
                  categories: attendanceTrend
                    .filter((r) => r.total > 0)
                    .map((r) => r.month),
                  series: [
                    {
                      name: "Attendance %",
                      data: attendanceTrend
                        .filter((r) => r.total > 0)
                        .map((r) => r.rate),
                    },
                  ],
                }}
              />
              <AnalyticsChart
                title="Approved overtime hours"
                type="area"
                payload={{
                  categories: overtimeTrend
                    .filter((r) => r.hours > 0)
                    .map((r) => r.month),
                  series: [
                    {
                      name: "Hours",
                      data: overtimeTrend
                        .filter((r) => r.hours > 0)
                        .map((r) => r.hours),
                    },
                  ],
                }}
              />
              <ResultsTable
                rows={
                  attendanceTrend.filter((r) => r.total > 0) as unknown as Array<
                    Record<string, unknown>
                  >
                }
                emptyTitle="No attendance data available for this period."
              />
            </>
          )}
        </div>
      )}

      {tab === "payroll" && (
        <div className="page-stack">
          {payErr && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
              {payErr}
            </div>
          )}
          {payLoading && !payroll ? (
            <LoadingAnalytics />
          ) : payroll ? (
            <>
              <KpiGrid
                items={Object.entries(
                  (payroll.totals as Record<string, number | null>) ?? {},
                ).map(([k, v]) => ({
                  label: humanizeKey(k),
                  value: v,
                  kind: metricKind(k) as "number" | "pct" | "currency",
                }))}
              />
              <AnalyticsChart
                title="Payroll cost trend"
                type="area"
                currency
                payload={{
                  categories: (
                    (payroll.trend as Array<{ month?: string; period?: string }>) ??
                    []
                  ).map((t) => String(t.month ?? t.period ?? "")),
                  series: [
                    {
                      name: "Gross",
                      data: (
                        (payroll.trend as Array<{ gross?: number }>) ?? []
                      ).map((t) => Number(t.gross ?? 0)),
                    },
                    {
                      name: "Net",
                      data: ((payroll.trend as Array<{ net?: number }>) ?? []).map(
                        (t) => Number(t.net ?? 0),
                      ),
                    },
                  ],
                }}
              />
              <ResultsTable
                rows={(payroll.trend as Array<Record<string, unknown>>) ?? []}
              />
            </>
          ) : (
            <EmptyAnalytics />
          )}
        </div>
      )}

      {tab === "performance" && (
        <div className="page-stack">
          {perfErr && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
              {perfErr}
            </div>
          )}
          {perfLoading && !performance ? (
            <LoadingAnalytics />
          ) : performance ? (
            <>
              <KpiGrid
                items={[
                  {
                    label: "Avg goal progress",
                    value:
                      (performance as { avgGoalProgress?: number }).avgGoalProgress ??
                      (performance.performance as { avgGoalProgress?: number } | undefined)
                        ?.avgGoalProgress,
                    kind: "pct",
                  },
                ]}
              />
              <ResultsTable
                rows={
                  (
                    (performance.reviews as Array<{
                      status: string;
                      _count?: { _all: number };
                    }>) ??
                    (
                      performance.performance as {
                        reviews?: Array<{
                          status: string;
                          _count?: { _all: number };
                        }>;
                      }
                    )?.reviews ??
                    []
                  ).map((r) => ({
                    status: r.status,
                    count: r._count?._all ?? 0,
                  }))
                }
                emptyTitle="No performance review rows"
              />
            </>
          ) : (
            <EmptyAnalytics />
          )}
        </div>
      )}

      {tab === "learning" && (
        <div className="page-stack">
          {learnErr && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
              {learnErr}
            </div>
          )}
          {learnLoading && !learning ? (
            <LoadingAnalytics />
          ) : learning ? (
            <KpiGrid
              items={(
                [
                  {
                    label: "Completion rate",
                    value: learning.completionRate,
                    kind: "pct" as const,
                  },
                  { label: "Certificates", value: learning.certificates },
                  { label: "Enrollments", value: learning.enrollments },
                  { label: "Completed", value: learning.completed },
                  { label: "Overdue", value: learning.overdue },
                  { label: "Training hours", value: learning.trainingHours },
                ] as Array<{
                  label: string;
                  value: unknown;
                  kind?: "number" | "pct" | "currency";
                }>
              ).filter((i) => i.value !== undefined)}
            />
          ) : (
            <EmptyAnalytics />
          )}
        </div>
      )}

      {tab === "engagement" && (
        <div className="page-stack">
          {engLoading && !engagement ? (
            <LoadingAnalytics />
          ) : engagement ? (
            <>
              <KpiGrid
                items={[
                  {
                    label: "Survey responses",
                    value:
                      engagement.surveyResponses ??
                      (Array.isArray(engagement.surveys)
                        ? (
                            engagement.surveys as Array<{ responses: number }>
                          ).reduce((s, x) => s + (x.responses ?? 0), 0)
                        : null),
                  },
                  { label: "Recognitions", value: engagement.recognitions },
                  {
                    label: "Active surveys",
                    value: engagement.activeSurveys,
                  },
                ]}
              />
              {Array.isArray(engagement.surveys) && (
                <ResultsTable
                  rows={engagement.surveys as Array<Record<string, unknown>>}
                  emptyTitle="No surveys"
                />
              )}
            </>
          ) : (
            <EmptyAnalytics />
          )}
        </div>
      )}

      {tab === "recruitment" && (
        <div className="page-stack">
          {recErr && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
              {recErr}
            </div>
          )}
          {recLoading && !recruitment ? (
            <LoadingAnalytics />
          ) : recruitment ? (
            <>
              <AnalyticsChart
                title="Recruitment pipeline"
                type="bar"
                payload={{
                  categories: (
                    (recruitment.funnel as Array<{ status: string }>) ?? []
                  ).map((f) => f.status),
                  series: [
                    {
                      name: "Candidates",
                      data: (
                        (recruitment.funnel as Array<{
                          _count?: { _all: number };
                          count?: number;
                        }>) ?? []
                      ).map((f) => f._count?._all ?? f.count ?? 0),
                    },
                  ],
                }}
              />
              <ResultsTable
                rows={(
                  (recruitment.funnel as Array<{
                    status: string;
                    _count?: { _all: number };
                  }>) ?? []
                ).map((f) => ({
                  status: f.status,
                  count: f._count?._all ?? 0,
                }))}
                emptyTitle="No recruitment funnel data"
              />
            </>
          ) : (
            <EmptyAnalytics />
          )}
        </div>
      )}

      {tab === "forecasting" && (
        <div className="page-stack">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
            {(forecast?.disclaimer as string) ??
              "Forecasts are projections, not verified future facts."}
          </div>
          {fcLoading && !forecast ? (
            <LoadingAnalytics />
          ) : forecast ? (
            <AnalyticsChart
              title="Headcount projection"
              type="line"
              payload={{
                categories: (
                  (forecast.projected as Array<{ label?: string; period?: string }>) ??
                  (forecast.headcount as { projected?: Array<{ label?: string }> })
                    ?.projected ??
                  []
                ).map((p) => String(p.label ?? p.period ?? "")),
                series: [
                  {
                    name: "Projected HC",
                    data: (
                      (forecast.projected as Array<{ value?: number }>) ??
                      (forecast.headcount as {
                        projected?: Array<{ value?: number }>;
                      })?.projected ??
                      []
                    ).map((p) => p.value ?? null),
                  },
                ],
              }}
            />
          ) : (
            <EmptyAnalytics />
          )}
        </div>
      )}

      {tab === "ai-insights" && (
        <div className="page-stack">
          <div className="hr-card space-y-2 p-4">
            <div className="text-sm font-medium">
              AI status: {settings?.ai?.provider ?? "…"}{" "}
              {settings?.ai?.configured
                ? "(configured)"
                : "(local facts only — not pretending AI is active)"}
            </div>
            <textarea
              className={fieldClass}
              rows={3}
              value={aiQ}
              onChange={(e) => setAiQ(e.target.value)}
            />
            <button
              type="button"
              className="dash-chip"
              disabled={busy || !aiQ.trim()}
              onClick={async () => {
                const res = (await post("/analytics/ai/ask", {
                  message: aiQ,
                })) as typeof aiReply;
                if (res) setAiReply(res);
              }}
            >
              Ask analytics AI
            </button>
            {aiReply && (
              <div className="rounded-lg border border-[#071D27]/10 bg-[#f7f6f4] p-3 text-sm">
                <div className="mb-1 text-xs opacity-60">
                  {aiReply.aiGenerated
                    ? "AI-generated explanation"
                    : "Verified facts / fallback"}{" "}
                  · {aiReply.provider}
                </div>
                <p className="whitespace-pre-wrap">{aiReply.reply}</p>
                {aiReply.limitations && (
                  <p className="mt-2 text-xs opacity-60">{aiReply.limitations}</p>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            className="dash-chip"
            disabled={busy}
            onClick={() => post("/analytics/insights/generate")}
          >
            Generate rule-based insights
          </button>
          <EntityDataTable
            rowKey={(r) => r.id}
            rows={insights ?? []}
            emptyTitle="No insights yet"
            columns={[
              { key: "c", header: "Category", render: (r) => r.category },
              { key: "t", header: "Title", render: (r) => r.title },
              {
                key: "s",
                header: "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "ai",
                header: "AI?",
                render: (r) => (r.isAiGenerated ? "Yes" : "Rules"),
              },
              {
                key: "a",
                header: "Actions",
                render: (r) => (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className="dash-chip"
                      onClick={() =>
                        post(`/analytics/insights/${r.id}/ack`, {
                          status: "ACKNOWLEDGED",
                        })
                      }
                    >
                      Ack
                    </button>
                    <button
                      type="button"
                      className="dash-chip"
                      onClick={() =>
                        post(`/analytics/insights/${r.id}/ack`, {
                          status: "DISMISSED",
                        })
                      }
                    >
                      Dismiss
                    </button>
                  </div>
                ),
              },
            ]}
          />
      </div>
      )}

      {tab === "reports" && (
        <EntityDataTable
          rowKey={(r) => r.id}
          rows={saved ?? []}
          emptyTitle="No saved reports"
          columns={[
            { key: "c", header: "Code", render: (r) => r.code },
            { key: "n", header: "Name", render: (r) => r.nameEn },
            { key: "d", header: "Dataset", render: (r) => r.dataset },
            {
              key: "m",
              header: "Metrics",
              render: (r) =>
                Array.isArray(r.metrics) ? r.metrics.join(", ") : "—",
            },
            {
              key: "a",
              header: "Actions",
              render: (r) => (
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    className="dash-chip"
                    onClick={() => {
                      setBuilder({
                        ...builder,
                        code: r.code,
                        nameEn: r.nameEn,
                        dataset: r.dataset,
                        metrics: Array.isArray(r.metrics) ? r.metrics : [],
                        chartType: r.chartType ?? "BAR",
                      });
                      setTab("report-builder");
                    }}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    className="dash-chip"
                    disabled={busy || !accessToken || !companyId}
                    onClick={async () => {
                      if (!accessToken || !companyId) return;
                      setBusy(true);
                      try {
                        await apiDelete(
                          `/analytics/reports/saved/${r.id}`,
                          accessToken,
                          companyId,
                        );
                        reloadSaved();
                        setMsg("Report deleted");
                      } catch (e) {
                        setMsg(e instanceof Error ? e.message : "Delete failed");
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === "report-builder" && (
        <div className="page-stack">
          <div className="hr-card page-stack p-7">
            <div>
              <h2 className="text-lg font-semibold text-[#071D27]">
                Report Builder
              </h2>
              <p className="mt-1 text-sm text-[#071D27]/60">
                Configure live HR datasets, run visualizations, save and export —
                no raw JSON.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span className="opacity-60">Report code</span>
                <input
                  className={fieldClass}
                  value={builder.code}
                  onChange={(e) =>
                    setBuilder({ ...builder, code: e.target.value })
                  }
                />
              </label>
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="opacity-60">Report name</span>
                <input
                  className={fieldClass}
                  value={builder.nameEn}
                  onChange={(e) =>
                    setBuilder({ ...builder, nameEn: e.target.value })
                  }
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="opacity-60">Data source</span>
                <select
                  className={fieldClass}
                  value={builder.dataset}
                  onChange={(e) => {
                    const dataset = e.target.value;
                    const fields =
                      templates?.find((t) => t.dataset === dataset)?.fields ??
                      [];
                    setBuilder({
                      ...builder,
                      dataset,
                      metrics: fields
                        .filter((f) => f.accessible)
                        .slice(0, 3)
                        .map((f) => f.key),
                    });
                    setRunResult(null);
                  }}
                >
                  {(templates ?? []).map((t) => (
                    <option key={t.dataset} value={t.dataset}>
                      {t.dataset}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="opacity-60">Visualization</span>
                <select
                  className={fieldClass}
                  value={builder.chartType}
                  onChange={(e) =>
                    setBuilder({ ...builder, chartType: e.target.value })
                  }
                >
                  {CHART_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="opacity-60">From</span>
                <input
                  type="date"
                  className={fieldClass}
                  value={builder.from}
                  onChange={(e) =>
                    setBuilder({ ...builder, from: e.target.value })
                  }
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="opacity-60">To</span>
                <input
                  type="date"
                  className={fieldClass}
                  value={builder.to}
                  onChange={(e) =>
                    setBuilder({ ...builder, to: e.target.value })
                  }
                />
              </label>
            </div>

            <div>
              <div className="mb-2 text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-taupe)]">
                Metrics
              </div>
              <div className="flex flex-wrap gap-2">
                {(activeTemplate?.fields ?? []).map((f) => {
                  const on = builder.metrics.includes(f.key);
                  return (
                    <button
                      key={f.key}
                      type="button"
                      disabled={!f.accessible}
                      className={`ios-seg ${on ? "is-active" : ""} ${
                        !f.accessible ? "opacity-40" : ""
                      }`}
                      onClick={() =>
                        setBuilder({
                          ...builder,
                          metrics: on
                            ? builder.metrics.filter((m) => m !== f.key)
                            : [...builder.metrics, f.key],
                        })
                      }
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="dash-chip"
                disabled={busy || !builder.metrics.length}
                onClick={runReport}
              >
                Run report
              </button>
              <button
                type="button"
                className="dash-chip"
                disabled={busy || !builder.metrics.length}
                onClick={() =>
                  post("/analytics/reports/saved", {
                    code: builder.code,
                    nameEn: builder.nameEn,
                    dataset: builder.dataset,
                    metrics: builder.metrics,
                    chartType: builder.chartType,
                    filters: {
                      from: builder.from || null,
                      to: builder.to || null,
                    },
                  })
                }
              >
                Save report
              </button>
              <button
                type="button"
                className="dash-chip"
                disabled={busy || !builder.metrics.length}
                onClick={exportCsv}
              >
                Export CSV
              </button>
            </div>
      </div>

          {busy && !runResult ? <LoadingAnalytics /> : null}

          {runResult && (
            <div className="page-stack">
              {runResult.empty ? (
                <EmptyAnalytics message={runResult.emptyMessage} />
              ) : (
                <>
                  {(builder.chartType === "KPI" ||
                    Object.keys(runResult.kpis ?? {}).length > 0) && (
                    <KpiGrid
                      items={Object.entries(runResult.kpis ?? {}).map(
                        ([k, v]) => ({
                          label: humanizeKey(k),
                          value: v,
                          kind: metricKind(k) as "number" | "pct" | "currency",
                        }),
                      )}
                    />
                  )}
                  {builder.chartType !== "KPI" &&
                    builder.chartType !== "TABLE" && (
                      <AnalyticsChart
                        title={`${runResult.dataset} · ${builder.chartType.replace(/_/g, " ")}`}
                        type={chartTypeToApex(builder.chartType)}
                        currency={runResult.dataset === "PAYROLL"}
                        payload={runResult.series}
                      />
                    )}
                  <ResultsTable
                    rows={runResult.table ?? []}
                    emptyTitle="No result rows"
                  />
                  {runResult.deniedMetrics &&
                    runResult.deniedMetrics.length > 0 && (
                      <div className="text-xs text-amber-700">
                        Restricted metrics omitted:{" "}
                        {runResult.deniedMetrics.join(", ")}
                      </div>
                    )}
                  <div className="text-xs opacity-60">
                    {runResult.dataQuality}
                    {runResult.note ? ` · ${runResult.note}` : ""}
                    {runResult.sourcePeriod
                      ? ` · ${String(runResult.sourcePeriod.from ?? "").slice(0, 10)} → ${String(runResult.sourcePeriod.to ?? "").slice(0, 10)}`
                      : ""}
                  </div>
                </>
              )}
            </div>
          )}

          {(saved ?? []).length > 0 && (
            <div className="hr-card p-4">
              <div className="mb-3 text-sm font-semibold">Saved reports</div>
              <div className="flex flex-wrap gap-2">
                {saved!.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="dash-chip"
                    onClick={() => {
                      setBuilder({
                        ...builder,
                        code: r.code,
                        nameEn: r.nameEn,
                        dataset: r.dataset,
                        metrics: Array.isArray(r.metrics) ? r.metrics : [],
                        chartType: r.chartType ?? "BAR",
                      });
                      setRunResult(null);
                    }}
                  >
                    {r.code} · {r.nameEn}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "settings" && (
        <div className="hr-card space-y-3 p-4 text-sm">
          <p>{settings?.note}</p>
          <KpiGrid
            items={[
              {
                label: "AI provider",
                value: settings?.ai?.provider ?? "—",
              },
              {
                label: "AI configured",
                value: settings?.ai?.configured ? "Yes" : "No",
              },
              {
                label: "Datasets",
                value: (settings?.datasets ?? []).length || "—",
              },
            ]}
          />
          <p className="opacity-60">
            Permissions: analytics.read/write · payroll/performance/training
            gates on sensitive domains · anonymous survey answers never exported.
            {can("analytics.write") ? " You can save reports." : ""}
          </p>
        </div>
      )}
      </FolderTabs>
    </div>
  );
}
