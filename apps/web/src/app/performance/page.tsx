"use client";

import { Suspense, useMemo, useState, type ReactNode } from "react";
import {
  Award,
  ClipboardCheck,
  Compass,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Scale,
  Target,
  TrendingUp,
  User,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useSyncedTab } from "@/hooks/useSyncedTab";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type Dash = {
  cyclesOpen: number;
  goalsActive: number;
  reviewsPending: number;
  reviewsFinalized: number;
  pipsActive: number;
  competencies: number;
  avgGoalProgress: number;
  completedGoals: number;
  ratingDistribution: Record<string, number>;
};

type Cycle = {
  id: string;
  code: string;
  nameEn: string;
  cycleType: string;
  year: number;
  status: string;
  startDate: string;
  endDate: string;
  _count?: { reviews: number; goals: number };
};

type Goal = {
  id: string;
  title: string;
  level: string;
  goalType: string;
  progress: number;
  status: string;
  cycle: string;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
  keyResults?: Array<{
    id: string;
    title: string;
    progress: number;
    currentValue: number;
    targetValue: number;
  }>;
  parent?: { title: string; level: string } | null;
};

type Review = {
  id: string;
  status: string;
  overallScore?: number | null;
  calibratedScore?: number | null;
  ratingLabel?: string | null;
  selfScore?: number | null;
  managerScore?: number | null;
  cycle?: { code: string; nameEn: string } | null;
  employee?: {
    id: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type Competency = {
  id: string;
  code: string;
  nameEn: string;
  category: string;
  maxLevel: number;
  isActive: boolean;
};

type Pip = {
  id: string;
  title: string;
  status: string;
  startDate: string;
  endDate: string;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type DevPlan = {
  id: string;
  title: string;
  status: string;
  careerGoal?: string | null;
  promotionReady: boolean;
  successionReady: boolean;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

type CompRec = {
  id: string;
  recType: string;
  status: string;
  recommendedPct?: number | null;
  rationale?: string | null;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    basicSalary?: string | number;
  } | null;
};

const TABS = [
  "dashboard",
  "cycles",
  "goals",
  "reviews",
  "competencies",
  "calibration",
  "pip",
  "development",
  "comp",
  "mine",
] as const;

const ICON = { size: 15, strokeWidth: 1.7 } as const;

const TAB_UI: Record<
  (typeof TABS)[number],
  { en: string; ar: string; icon: ReactNode }
> = {
  dashboard: { en: "Dashboard", ar: "لوحة", icon: <LayoutDashboard {...ICON} /> },
  cycles: { en: "Cycles", ar: "دورات", icon: <ClipboardCheck {...ICON} /> },
  goals: { en: "Goals", ar: "أهداف", icon: <Target {...ICON} /> },
  reviews: { en: "Reviews", ar: "مراجعات", icon: <ListChecks {...ICON} /> },
  competencies: { en: "Competencies", ar: "كفاءات", icon: <Award {...ICON} /> },
  calibration: { en: "Calibration", ar: "معايرة", icon: <Scale {...ICON} /> },
  pip: { en: "Improvement", ar: "تحسين", icon: <TrendingUp {...ICON} /> },
  development: { en: "Development", ar: "تطوير", icon: <Compass {...ICON} /> },
  comp: { en: "Compensation", ar: "تعويضات", icon: <Gauge {...ICON} /> },
  mine: { en: "Mine", ar: "لي", icon: <User {...ICON} /> },
};

function PerformancePageInner() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, can } = useAuthStore();
  const canWrite = can("performance.write");
  const [tab, setTab] = useSyncedTab<(typeof TABS)[number]>(
    "tab",
    "dashboard",
    TABS,
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const { data: dash, reload: reloadDash, companyId } =
    useCompanyApi<Dash>("/pm/dashboard");
  const { data: cycles, reload: reloadCycles } =
    useCompanyApi<Cycle[]>("/pm/cycles");
  const { data: goals, reload: reloadGoals } =
    useCompanyApi<Goal[]>("/pm/goals");
  const { data: reviews, reload: reloadReviews } =
    useCompanyApi<Review[]>("/pm/reviews");
  const { data: competencies, reload: reloadComps } =
    useCompanyApi<Competency[]>("/pm/competencies");
  const { data: calibrations, reload: reloadCal } =
    useCompanyApi<
      Array<{
        id: string;
        nameEn: string;
        status: string;
        cycle?: { code: string } | null;
        adjustments: unknown[];
      }>
    >("/pm/calibration");
  const { data: pips, reload: reloadPips } = useCompanyApi<Pip[]>("/pm/pip");
  const { data: development, reload: reloadDev } =
    useCompanyApi<DevPlan[]>("/pm/development");
  const { data: compRecs, reload: reloadRecs } =
    useCompanyApi<CompRec[]>("/pm/compensation-recs");
  const { data: myGoals } = useCompanyApi<Goal[]>("/pm/me/goals");
  const { data: myReviews } = useCompanyApi<{
    asEmployee: Review[];
    asManager: Review[];
  }>("/pm/me/reviews");
  const { data: employees } = useCompanyApi<
    Array<{
      id: string;
      employeeNumber: string;
      firstNameEn: string;
      lastNameEn: string;
    }>
  >("/employees?status=ACTIVE");

  const [cycleForm, setCycleForm] = useState({
    code: "2026-H2",
    nameEn: "H2 2026 Performance",
    cycleType: "SEMIANNUAL",
    year: "2026",
    startDate: "2026-07-01",
    endDate: "2026-12-31",
  });
  const [goalForm, setGoalForm] = useState({
    title: "",
    level: "EMPLOYEE",
    employeeId: "",
    goalType: "OBJECTIVE",
    cycle: "2026-H2",
    kr1: "",
    kr2: "",
  });
  const [compForm, setCompForm] = useState({
    code: "LEAD",
    nameEn: "Leadership",
    category: "LEADERSHIP",
  });
  const [pipForm, setPipForm] = useState({
    employeeId: "",
    title: "",
    issueSummary: "",
    endDate: "",
  });
  const [devForm, setDevForm] = useState({
    employeeId: "",
      title: "",
    careerGoal: "",
  });
  const [recForm, setRecForm] = useState({
      employeeId: "",
    recType: "MERIT",
    recommendedPct: "5",
    rationale: "",
    reviewId: "",
  });
  const [feedbackForm, setFeedbackForm] = useState({
    reviewId: "",
    feedbackType: "MANAGER",
    score: "4",
    comments: "",
  });

  const distRows = useMemo(
    () =>
      Object.entries(dash?.ratingDistribution ?? {}).map(([k, v]) => ({
        id: k,
        label: k,
        count: v,
      })),
    [dash],
  );

  async function post(path: string, body: Record<string, unknown> = {}) {
    if (!accessToken || !companyId) return;
    setBusy(true);
    setMsg(null);
    try {
      await apiPost(path, accessToken, body, companyId);
      setMsg(ar ? "تم" : "Saved");
      reloadDash();
      reloadCycles();
      reloadGoals();
      reloadReviews();
      reloadComps();
      reloadCal();
      reloadPips();
      reloadDev();
      reloadRecs();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "إدارة الأداء" : "Performance Management"}
        description={
          ar
            ? "دورات التقييم، الأهداف وOKRs، المراجعات، الكفاءات، المعايرة، خطط التحسين والتطوير."
            : "Review cycles, goals & OKRs, evaluations, competencies, calibration, PIP and development."
        }
      />

      <FolderTabs
        layoutGroup="performance"
        value={tab}
        onChange={(id) => setTab(id as (typeof TABS)[number])}
        tabs={TABS.map((t) => ({
          id: t,
          label: ar ? TAB_UI[t].ar : TAB_UI[t].en,
          icon: TAB_UI[t].icon,
        }))}
      >
      {msg ? <p className="text-[12px] text-[var(--text-taupe)]">{msg}</p> : null}

      {tab === "dashboard" ? (
        <div className="page-stack">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              [ar ? "دورات مفتوحة" : "Open cycles", dash?.cyclesOpen],
              [ar ? "أهداف نشطة" : "Active goals", dash?.goalsActive],
              [ar ? "مراجعات معلّقة" : "Pending reviews", dash?.reviewsPending],
              [ar ? "متوسط التقدم" : "Avg goal %", dash?.avgGoalProgress],
              [ar ? "مراجعات نهائية" : "Finalized", dash?.reviewsFinalized],
              [ar ? "خطط تحسين" : "Active PIPs", dash?.pipsActive],
              [ar ? "كفاءات" : "Competencies", dash?.competencies],
              [ar ? "أهداف مكتملة" : "Goals done", dash?.completedGoals],
            ].map(([label, val]) => (
              <div key={String(label)} className="hr-card p-4">
                <p className="label-caps">{label}</p>
                <p className="mt-2 text-[22px] font-semibold">{val ?? 0}</p>
              </div>
            ))}
          </div>
          <EntityDataTable
            title={ar ? "توزيع التقييمات" : "Rating distribution"}
            rows={distRows}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا تقييمات نهائية بعد" : "No finalized ratings yet"}
            columns={[
              { key: "l", header: ar ? "التصنيف" : "Rating", render: (r) => r.label },
              {
                key: "c",
                header: ar ? "العدد" : "Count",
                render: (r) => String(r.count),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "cycles" ? (
        <div className="page-stack">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <input
                className={fieldClass}
                value={cycleForm.code}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, code: e.target.value })
                }
                placeholder="Code"
              />
              <input
                className={fieldClass}
                value={cycleForm.nameEn}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, nameEn: e.target.value })
                }
                placeholder="Name"
              />
              <select
                className={fieldClass}
                value={cycleForm.cycleType}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, cycleType: e.target.value })
                }
              >
                {[
                  "ANNUAL",
                  "SEMIANNUAL",
                  "QUARTERLY",
                  "MONTHLY",
                  "PROBATION",
                  "PROJECT",
                  "CUSTOM",
                ].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]"
                disabled={busy}
                onClick={() =>
                  post("/pm/cycles", {
                    ...cycleForm,
                    year: Number(cycleForm.year),
                  })
                }
              >
                {ar ? "حفظ الدورة" : "Save cycle"}
              </button>
            </div>
          ) : null}
          <EntityDataTable
            rows={cycles ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا دورات" : "No cycles"}
            columns={[
              { key: "c", header: "Code", render: (r) => r.code },
              { key: "n", header: ar ? "الاسم" : "Name", render: (r) => r.nameEn },
              { key: "t", header: "Type", render: (r) => r.cycleType },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "r",
                header: ar ? "مراجعات" : "Reviews",
                render: (r) => String(r._count?.reviews ?? 0),
              },
              {
                key: "a",
                header: "",
                render: (r) =>
                  canWrite ? (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className="dash-chip"
                        disabled={busy}
                        onClick={() => post(`/pm/cycles/${r.id}/open`)}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        className="dash-chip"
                        disabled={busy}
                        onClick={() =>
                          post(`/pm/cycles/${r.id}/generate-reviews`)
                        }
                      >
                        Generate reviews
                      </button>
                    </div>
                  ) : null,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "goals" ? (
        <div className="page-stack">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-3">
              <input
                className={fieldClass}
                value={goalForm.title}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, title: e.target.value })
                }
                placeholder="Objective / goal title"
              />
              <select
                className={fieldClass}
                value={goalForm.level}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, level: e.target.value })
                }
              >
                {["COMPANY", "DEPARTMENT", "TEAM", "EMPLOYEE"].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <select
                className={fieldClass}
                value={goalForm.employeeId}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, employeeId: e.target.value })
                }
              >
                <option value="">{ar ? "موظف (اختياري)" : "Employee (optional)"}</option>
                {(employees ?? []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} · {e.firstNameEn}
                  </option>
                ))}
              </select>
              <input
                className={fieldClass}
                value={goalForm.kr1}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, kr1: e.target.value })
                }
                placeholder="Key result 1"
              />
              <input
                className={fieldClass}
                value={goalForm.kr2}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, kr2: e.target.value })
                }
                placeholder="Key result 2"
              />
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]"
                disabled={busy || !goalForm.title}
                onClick={() =>
                  post("/pm/goals", {
                    title: goalForm.title,
                    level: goalForm.level,
                    employeeId: goalForm.employeeId || undefined,
                    goalType: goalForm.goalType,
                    cycle: goalForm.cycle,
                    keyResults: [goalForm.kr1, goalForm.kr2]
                      .filter(Boolean)
                      .map((title) => ({
                        title,
                        targetValue: 100,
                        currentValue: 0,
                      })),
                  })
                }
              >
                {ar ? "حفظ الهدف" : "Save goal / OKR"}
              </button>
            </div>
          ) : null}
          <EntityDataTable
            rows={goals ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا أهداف" : "No goals"}
            columns={[
              { key: "t", header: ar ? "العنوان" : "Title", render: (r) => r.title },
              { key: "l", header: ar ? "المستوى" : "Level", render: (r) => r.level },
              {
                key: "e",
                header: ar ? "الموظف" : "Owner",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : r.level,
              },
              {
                key: "p",
                header: "%",
                render: (r) => `${r.progress}%`,
              },
              {
                key: "kr",
                header: "KRs",
                render: (r) => String(r.keyResults?.length ?? 0),
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "reviews" ? (
        <div className="page-stack">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-5">
              <select
                className={fieldClass}
                value={feedbackForm.reviewId}
                onChange={(e) =>
                  setFeedbackForm({ ...feedbackForm, reviewId: e.target.value })
                }
              >
                <option value="">{ar ? "مراجعة" : "Review"}</option>
                {(reviews ?? []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.employee?.employeeNumber} · {r.cycle?.code} · {r.status}
                  </option>
                ))}
              </select>
              <select
                className={fieldClass}
                value={feedbackForm.feedbackType}
                onChange={(e) =>
                  setFeedbackForm({
                    ...feedbackForm,
                    feedbackType: e.target.value,
                  })
                }
              >
                {["SELF", "MANAGER", "PEER", "HR"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                className={fieldClass}
                value={feedbackForm.score}
                onChange={(e) =>
                  setFeedbackForm({ ...feedbackForm, score: e.target.value })
                }
                placeholder="Score 1-5"
              />
              <input
                className={fieldClass}
                value={feedbackForm.comments}
                onChange={(e) =>
                  setFeedbackForm({ ...feedbackForm, comments: e.target.value })
                }
                placeholder="Comments"
              />
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]"
                disabled={busy || !feedbackForm.reviewId}
                onClick={() =>
                  post(`/pm/reviews/${feedbackForm.reviewId}/feedback`, {
                    feedbackType: feedbackForm.feedbackType,
                    score: Number(feedbackForm.score),
                    comments: feedbackForm.comments,
                  })
                }
              >
                Submit feedback
              </button>
            </div>
          ) : null}
      <EntityDataTable
            rows={reviews ?? []}
        rowKey={(r) => r.id}
            emptyTitle={ar ? "لا مراجعات — أنشئ دورة وولّد المراجعات" : "No reviews — open a cycle and generate"}
        columns={[
          {
                key: "e",
                header: ar ? "الموظف" : "Employee",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : "—",
              },
              {
                key: "c",
                header: ar ? "الدورة" : "Cycle",
                render: (r) => r.cycle?.code ?? "—",
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "sc",
                header: ar ? "الدرجة" : "Score",
                render: (r) =>
                  String(r.calibratedScore ?? r.overallScore ?? "—"),
              },
              {
                key: "rt",
                header: ar ? "التصنيف" : "Rating",
                render: (r) => r.ratingLabel ?? "—",
              },
              {
                key: "a",
                header: "",
                render: (r) =>
                  canWrite && r.status !== "FINALIZED" ? (
                    <button
                      type="button"
                      className="dash-chip"
                      disabled={busy}
                      onClick={() => post(`/pm/reviews/${r.id}/finalize`)}
                    >
                      Finalize
                    </button>
                  ) : null,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "competencies" ? (
        <div className="page-stack">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <input
                className={fieldClass}
                value={compForm.code}
                onChange={(e) =>
                  setCompForm({ ...compForm, code: e.target.value })
                }
                placeholder="Code"
              />
              <input
                className={fieldClass}
                value={compForm.nameEn}
                onChange={(e) =>
                  setCompForm({ ...compForm, nameEn: e.target.value })
                }
                placeholder="Name"
              />
              <select
                className={fieldClass}
                value={compForm.category}
                onChange={(e) =>
                  setCompForm({ ...compForm, category: e.target.value })
                }
              >
                {["TECHNICAL", "BEHAVIORAL", "LEADERSHIP", "FUNCTIONAL"].map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ),
                )}
              </select>
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]"
                disabled={busy}
                onClick={() => post("/pm/competencies", compForm)}
              >
                Save competency
              </button>
            </div>
          ) : null}
          <EntityDataTable
            rows={competencies ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا كفاءات" : "No competencies"}
            columns={[
              { key: "c", header: "Code", render: (r) => r.code },
              { key: "n", header: ar ? "الاسم" : "Name", render: (r) => r.nameEn },
              {
                key: "cat",
                header: ar ? "فئة" : "Category",
                render: (r) => r.category,
              },
              {
                key: "m",
                header: ar ? "مستويات" : "Levels",
                render: (r) => String(r.maxLevel),
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
            render: (r) => (
                  <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} />
            ),
          },
        ]}
      />
        </div>
      ) : null}

      {tab === "calibration" ? (
        <div className="page-stack">
          {canWrite && (cycles ?? [])[0] ? (
            <button
              type="button"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
              disabled={busy}
              onClick={() =>
                post("/pm/calibration", {
                  cycleId: (cycles ?? [])[0].id,
                  nameEn: `Calibration ${(cycles ?? [])[0].code}`,
                })
              }
            >
              {ar ? "جلسة معايرة" : "Create calibration session"}
            </button>
          ) : null}
          <EntityDataTable
            rows={calibrations ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا جلسات معايرة" : "No calibration sessions"}
            columns={[
              { key: "n", header: ar ? "الاسم" : "Name", render: (r) => r.nameEn },
              {
                key: "c",
                header: ar ? "الدورة" : "Cycle",
                render: (r) => r.cycle?.code ?? "—",
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "a",
                header: ar ? "تعديلات" : "Adjustments",
                render: (r) => String(r.adjustments?.length ?? 0),
              },
            ]}
          />
          {canWrite && (calibrations ?? [])[0] && (reviews ?? [])[0] ? (
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={() =>
                post(`/pm/calibration/${(calibrations ?? [])[0].id}/adjust`, {
                  reviewId: (reviews ?? [])[0].id,
                  adjustedScore: 3.5,
                  comments: "Calibration adjustment",
                })
              }
            >
              Adjust first review to 3.5 (demo)
            </button>
          ) : null}
        </div>
      ) : null}

      {tab === "pip" ? (
        <div className="page-stack">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
          <select
            className={fieldClass}
                value={pipForm.employeeId}
                onChange={(e) =>
                  setPipForm({ ...pipForm, employeeId: e.target.value })
                }
              >
                <option value="">{ar ? "موظف" : "Employee"}</option>
                {(employees ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNumber} · {e.firstNameEn}
              </option>
            ))}
          </select>
        <input
          className={fieldClass}
                value={pipForm.title}
                onChange={(e) =>
                  setPipForm({ ...pipForm, title: e.target.value })
                }
                placeholder="PIP title"
        />
        <input
          className={fieldClass}
                value={pipForm.issueSummary}
                onChange={(e) =>
                  setPipForm({ ...pipForm, issueSummary: e.target.value })
                }
                placeholder="Issue summary"
              />
              <input
                type="date"
                className={fieldClass}
                value={pipForm.endDate}
                onChange={(e) =>
                  setPipForm({ ...pipForm, endDate: e.target.value })
                }
              />
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em] sm:col-span-4"
                disabled={busy || !pipForm.employeeId || !pipForm.title}
                onClick={() =>
                  post("/pm/pip", {
                    ...pipForm,
                    endDate:
                      pipForm.endDate ||
                      new Date(Date.now() + 90 * 86400000)
                        .toISOString()
                        .slice(0, 10),
                    checkpoints: [
                      { title: "30-day checkpoint" },
                      { title: "60-day checkpoint" },
                      { title: "90-day checkpoint" },
                    ],
                  })
                }
              >
                Create PIP
              </button>
            </div>
          ) : null}
          <EntityDataTable
            rows={pips ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا خطط تحسين" : "No PIPs"}
            columns={[
              {
                key: "e",
                header: ar ? "الموظف" : "Employee",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : "—",
              },
              { key: "t", header: ar ? "العنوان" : "Title", render: (r) => r.title },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "a",
                header: "",
                render: (r) =>
                  canWrite && r.status === "DRAFT" ? (
                    <button
                      type="button"
                      className="dash-chip"
                      disabled={busy}
                      onClick={() => post(`/pm/pip/${r.id}/activate`)}
                    >
                      Activate
                    </button>
                  ) : canWrite && r.status === "ACTIVE" ? (
                    <button
                      type="button"
                      className="dash-chip"
                      disabled={busy}
                      onClick={() => post(`/pm/pip/${r.id}/complete_success`)}
                    >
                      Complete success
                    </button>
                  ) : null,
              },
            ]}
          />
          <p className="text-[11px] text-[var(--text-taupe)]">
            {ar
              ? "نتائج PIP لا تنهي التوظيف تلقائياً."
              : "PIP outcomes never auto-terminate employment."}
          </p>
        </div>
      ) : null}

      {tab === "development" ? (
        <div className="page-stack">
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <select
                className={fieldClass}
                value={devForm.employeeId}
                onChange={(e) =>
                  setDevForm({ ...devForm, employeeId: e.target.value })
                }
              >
                <option value="">{ar ? "موظف" : "Employee"}</option>
                {(employees ?? []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} · {e.firstNameEn}
                  </option>
                ))}
              </select>
              <input
                className={fieldClass}
                value={devForm.title}
                onChange={(e) =>
                  setDevForm({ ...devForm, title: e.target.value })
                }
                placeholder="Plan title"
              />
            <input
              className={fieldClass}
                value={devForm.careerGoal}
                onChange={(e) =>
                  setDevForm({ ...devForm, careerGoal: e.target.value })
                }
                placeholder="Career goal"
              />
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]"
                disabled={busy || !devForm.employeeId || !devForm.title}
                onClick={() =>
                  post("/pm/development", {
                    ...devForm,
                    activities: [
                      {
                        title: "Mentorship sessions",
                        activityType: "MENTORSHIP",
                      },
                      { title: "Role stretch project", activityType: "PROJECT" },
                    ],
                  })
                }
              >
                Save plan
              </button>
            </div>
          ) : null}
          <EntityDataTable
            rows={development ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا خطط تطوير" : "No development plans"}
            columns={[
              {
                key: "e",
                header: ar ? "الموظف" : "Employee",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : "—",
              },
              { key: "t", header: ar ? "العنوان" : "Title", render: (r) => r.title },
              {
                key: "c",
                header: ar ? "هدف مهني" : "Career goal",
                render: (r) => r.careerGoal ?? "—",
              },
              {
                key: "p",
                header: ar ? "جاهزية ترقية" : "Promo ready",
                render: (r) => (r.promotionReady ? "Yes" : "No"),
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "comp" ? (
        <div className="page-stack">
          <p className="text-[12px] text-[var(--text-taupe)]">
            {ar
              ? "توصيات فقط — لا تغيّر الرواتب تلقائياً. التحويل ينشئ مسودة مراجعة راتب (الموجة 10)."
              : "Recommendations only — never auto-change salaries. Convert creates a Wave 10 salary revision draft."}
          </p>
          {canWrite ? (
            <div className="hr-card grid gap-2 p-4 sm:grid-cols-4">
              <select
                className={fieldClass}
                value={recForm.employeeId}
                onChange={(e) =>
                  setRecForm({ ...recForm, employeeId: e.target.value })
                }
              >
                <option value="">{ar ? "موظف" : "Employee"}</option>
                {(employees ?? []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} · {e.firstNameEn}
                  </option>
                ))}
              </select>
            <select
              className={fieldClass}
                value={recForm.recType}
                onChange={(e) =>
                  setRecForm({ ...recForm, recType: e.target.value })
                }
              >
                {["MERIT", "BONUS", "PROMOTION", "INCENTIVE"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
            </select>
              <input
                className={fieldClass}
                value={recForm.recommendedPct}
                onChange={(e) =>
                  setRecForm({ ...recForm, recommendedPct: e.target.value })
                }
                placeholder="% increase"
              />
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] text-[11px] font-semibold uppercase tracking-[0.14em]"
                disabled={busy || !recForm.employeeId}
                onClick={() =>
                  post("/pm/compensation-recs", {
                    employeeId: recForm.employeeId,
                    recType: recForm.recType,
                    recommendedPct: Number(recForm.recommendedPct),
                    rationale: recForm.rationale || "Performance-based merit",
                    reviewId: recForm.reviewId || undefined,
                  })
                }
              >
                Create recommendation
              </button>
            </div>
          ) : null}
          <EntityDataTable
            rows={compRecs ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا توصيات" : "No compensation recommendations"}
            columns={[
              {
                key: "e",
                header: ar ? "الموظف" : "Employee",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : "—",
              },
              { key: "t", header: "Type", render: (r) => r.recType },
              {
                key: "p",
                header: "%",
                render: (r) => String(r.recommendedPct ?? "—"),
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "a",
                header: "",
                render: (r) =>
                  canWrite && r.status === "DRAFT" ? (
                    <button
                      type="button"
                      className="dash-chip"
                      disabled={busy}
                      onClick={() =>
                        post(`/pm/compensation-recs/${r.id}/convert`)
                      }
                    >
                      Convert to salary revision draft
                    </button>
                  ) : null,
              },
            ]}
          />
        </div>
        ) : null}

      {tab === "mine" ? (
        <div className="page-stack">
          <EntityDataTable
            title={ar ? "أهدافي" : "My goals"}
            rows={myGoals ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا أهداف" : "No personal goals"}
            columns={[
              { key: "t", header: ar ? "العنوان" : "Title", render: (r) => r.title },
              { key: "l", header: ar ? "المستوى" : "Level", render: (r) => r.level },
              {
                key: "p",
                header: "%",
                render: (r) => `${r.progress}%`,
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
            ]}
          />
          <EntityDataTable
            title={ar ? "مراجعاتي" : "My reviews"}
            rows={myReviews?.asEmployee ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا مراجعات" : "No reviews as employee"}
            columns={[
              {
                key: "c",
                header: ar ? "الدورة" : "Cycle",
                render: (r) => r.cycle?.nameEn ?? r.cycle?.code ?? "—",
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "sc",
                header: ar ? "الدرجة" : "Score",
                render: (r) =>
                  String(r.calibratedScore ?? r.overallScore ?? "—"),
              },
            ]}
          />
          <EntityDataTable
            title={ar ? "مراجعات فريقي" : "Team reviews (as manager)"}
            rows={myReviews?.asManager ?? []}
            rowKey={(r) => r.id}
            emptyTitle={ar ? "لا مراجعات فريق" : "No team reviews"}
            columns={[
              {
                key: "e",
                header: ar ? "الموظف" : "Employee",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : "—",
              },
              {
                key: "s",
                header: ar ? "الحالة" : "Status",
                render: (r) => <StatusBadge status={r.status} />,
              },
              {
                key: "sc",
                header: ar ? "الدرجة" : "Score",
                render: (r) =>
                  String(r.calibratedScore ?? r.overallScore ?? "—"),
              },
            ]}
          />
        </div>
      ) : null}
      </FolderTabs>
    </div>
  );
}

export default function PerformancePage() {
  return (
    <Suspense fallback={<div className="hr-card p-4 text-sm opacity-70">Loading…</div>}>
      <PerformancePageInner />
    </Suspense>
  );
}
