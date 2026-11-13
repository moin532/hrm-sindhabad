"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { API_BASE } from "@/lib/api-base";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import {
  fmtShortDate,
  money,
  monthTitle,
  periodCode,
  runTypeLabel,
  statusBadge,
  type PayrollSummary,
} from "../../_lib/payroll-ui";
import { AdjustmentsTab } from "./AdjustmentsTab";

type RunDetail = {
  id: string;
  status: string;
  runType: string;
  notes?: string | null;
  createdAt: string;
  issueDate?: string | null;
  approvedAt?: string | null;
  lockedAt?: string | null;
  period?: { year: number; month: number; label: string } | null;
  company?: { nameEn: string; code: string } | null;
  summary?: PayrollSummary;
  items?: Array<{
    id: string;
    basicSalary: string | number;
    housingAllowance: string | number;
    transportAllowance: string | number;
    otherAllowances: string | number;
    overtimePay: string | number;
    deductions: string | number;
    gosiEmployee: string | number;
    gosiEmployer: string | number;
    netPay: string | number;
    grossPay: string | number;
    employee?: {
      employeeNumber: string;
      firstNameEn: string;
      lastNameEn: string;
      department?: { nameEn: string } | null;
    } | null;
    snapshot?: { name?: string; employeeNumber?: string } | null;
  }>;
  payslips?: Array<{ id: string; employeeId: string; issuedAt: string }>;
  adjustments?: Array<{
    id: string;
    adjType: string;
    code: string;
    description?: string | null;
    amount: string | number;
    status: string;
    source?: string;
    createdAt?: string;
    employeeId?: string;
    employee?: {
      employeeNumber: string;
      firstNameEn: string;
      lastNameEn: string;
    } | null;
  }>;
  wageFiles?: Array<{ id: string; format: string }>;
};

const TABS = [
  "summary",
  "payslips",
  "excluded",
  "adjustments",
  "gosi",
  "compare",
  "notes",
] as const;

type Tab = (typeof TABS)[number];

function PayrollDetailInner() {
  const params = useParams();
  const id = String(params.id ?? "");
  const search = useSearchParams();
  const tabParam = search.get("tab") as Tab | null;
  const tab: Tab =
    tabParam && (TABS as readonly string[]).includes(tabParam)
      ? tabParam
      : "summary";
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, can, activeCompany } = useAuthStore();
  const canRun = can("payroll.run");
  const canApprove = can("payroll.approve");
  const { data, loading, error, reload, companyId } = useCompanyApi<RunDetail>(
    id ? `/payroll/runs/${id}` : null,
  );
  const [busy, setBusy] = useState(false);

  const summary = data?.summary;
  const title = monthTitle(data?.period?.year, data?.period?.month, ar);
  const badge = statusBadge(data?.status);

  const tabLabels: Record<Tab, string> = {
    summary: ar ? "الملخص" : "Summary",
    payslips: ar
      ? `كشوف (${data?.payslips?.length ?? data?.items?.length ?? 0})`
      : `Payslips (${data?.payslips?.length ?? data?.items?.length ?? 0})`,
    excluded: ar ? "مستبعدون (0)" : "Excluded Employees (0)",
    adjustments: ar
      ? `خصومات/إضافات (${data?.adjustments?.length ?? 0})`
      : `Deductions/Additions (${data?.adjustments?.length ?? 0})`,
    gosi: "GOSI",
    compare: ar ? "مقارنة" : "Compare",
    notes: ar ? "ملاحظات" : "Notes",
  };

  function setTab(next: Tab) {
    router.replace(`/payroll/runs/${id}?tab=${next}`);
  }

  async function act(action: string) {
    if (!accessToken || !companyId || !id) return;
    setBusy(true);
    try {
      await apiPost(`/payroll/runs/${id}/${action}`, accessToken, {}, companyId);
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function exportWps() {
    if (!accessToken || !companyId || !id) return;
    window.open(
      `${API_BASE}/payroll/runs/${id}/wps?companyId=${companyId}`,
      "_blank",
    );
  }

  const deductionSlices = useMemo(() => {
    if (!summary) return [];
    const absent = summary.absentDeduction ?? 0;
    const late = summary.lateDeduction ?? 0;
    const other = Math.max(
      0,
      summary.deductions - absent - late - (summary.unpaidDeduction ?? 0),
    );
    return [
      { label: ar ? "غياب" : "Absent", amount: absent, color: "#94a3b8" },
      { label: ar ? "تأخير" : "Lates", amount: late, color: "#cbd5e1" },
      {
        label: "GOSI",
        amount: summary.gosiEmployee,
        color: "#1a73e8",
      },
      {
        label: ar ? "خصومات أخرى" : "Other deductions",
        amount: other + (summary.unpaidDeduction ?? 0),
        color: "#0ea5e9",
      },
    ];
  }, [summary, ar]);

  const earningSlices = useMemo(() => {
    if (!summary) return [];
    return [
      {
        label: ar ? "عمل إضافي" : "Overtime",
        amount: summary.overtimePay,
        color: "#64748b",
      },
      {
        label: ar ? "أخرى" : "Others",
        amount: Math.max(0, summary.adjustments),
        color: "#94a3b8",
      },
    ];
  }, [summary, ar]);

  if (loading) {
    return <div className="hr-card p-6 text-sm opacity-60">Loading…</div>;
  }
  if (error || !data) {
    return (
      <div className="page-stack">
        <PageHeader title="Payroll" description={error ?? "Not found"} />
        <Link href="/payroll" className="dash-chip">
          Back
        </Link>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={title}
        description={`${runTypeLabel(data.runType, ar)} · ${data.company?.nameEn ?? activeCompany?.nameEn ?? ""} · ${periodCode(data.period?.year, data.period?.month)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canRun &&
            ["DRAFT", "CALCULATED", "IN_REVIEW"].includes(data.status) ? (
              <button
                type="button"
                className="dash-chip"
                disabled={busy}
                onClick={() => void act("calculate")}
              >
                {data.status === "DRAFT"
                  ? ar
                    ? "حساب"
                    : "Calculate"
                  : ar
                    ? "إعادة الحساب"
                    : "Recalculate"}
              </button>
            ) : null}
            {canApprove &&
            (data.status === "CALCULATED" || data.status === "IN_REVIEW") ? (
              <button
                type="button"
                className="rounded-lg bg-orange-500 px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
                disabled={busy}
                onClick={() => void act("approve")}
              >
                {ar ? "إعادة إصدار / اعتماد" : "Reissue / Approve"}
              </button>
            ) : null}
            {canApprove && data.status === "APPROVED" ? (
              <button
                type="button"
                className="dash-primary-btn rounded-[0.9rem] px-4 py-2 text-[11px] font-semibold uppercase"
                disabled={busy}
                onClick={() => void act("lock")}
              >
                Lock
              </button>
            ) : null}
            <button
              type="button"
              className="dash-chip"
              onClick={() => void exportWps()}
            >
              {ar ? "تصدير" : "Export"}
            </button>
            <Link href="/payroll" className="dash-chip">
              {ar ? "كل المسيرات" : "All payrolls"}
            </Link>
          </div>
        }
      />

      {/* Top KPI cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label={ar ? "صافي المسير" : "Payroll Total Net Pay"}
          value={money(summary?.netPay)}
          hint={ar ? "بعد الخصومات" : "Total netpay after deductions"}
          valueClass="text-[#1a73e8]"
        />
        <Kpi
          label={ar ? "إجمالي الإضافات" : "Total Additions"}
          value={money(summary?.totalAdditions)}
          hint={ar ? "إضافات الرواتب" : "Total salaries additions"}
          valueClass="text-[var(--semantic-success-fg)]"
        />
        <Kpi
          label={ar ? "إجمالي الخصومات" : "Total Deductions"}
          value={money(summary?.totalDeductions)}
          hint={ar ? "خصومات الرواتب" : "Total salaries deductions"}
          valueClass="text-rose-600"
        />
        <Kpi
          label={ar ? "فترة المسير" : "Payroll Date"}
          value={periodCode(data.period?.year, data.period?.month)}
          hint={title}
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#071D27]/08">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={`px-3 py-2 text-[13px] font-medium transition ${
              tab === t
                ? "border-b-2 border-[#1a73e8] text-[#1a73e8]"
                : "text-[var(--text-taupe)] hover:text-[#071D27]"
            }`}
            onClick={() => setTab(t)}
          >
            {tabLabels[t]}
          </button>
        ))}
      </div>

      {tab === "summary" ? (
        <div className="page-stack">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="hr-card p-4">
              <p className="text-[12px] opacity-55">
                {ar ? "حالة المسير" : "Payroll status"}
              </p>
              <span
                className={`mt-2 inline-flex rounded-full px-3 py-1 text-[12px] font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
              <p className="mt-2 text-[11px] opacity-45">{data.status}</p>
            </div>
            <div className="hr-card p-4">
              <p className="text-[12px] opacity-55">
                {ar ? "إجمالي الأساسي فقط" : "Total basic salaries only"}
              </p>
              <p className="mt-2 text-[22px] font-semibold tabular-nums">
                {money(summary?.basicSalary)}
              </p>
            </div>
            <div className="hr-card p-4">
              <p className="text-[12px] opacity-55">
                {ar ? "إجمالي البدلات فقط" : "Total allowances only"}
              </p>
              <p className="mt-2 text-[22px] font-semibold tabular-nums text-[var(--semantic-success-fg)]">
                {money(summary?.allowances)}
                <span className="text-[14px]">+</span>
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SummaryChartCard
              title={ar ? "ملخص الخصومات" : "Deductions Summary"}
              total={summary?.totalDeductions ?? 0}
              slices={deductionSlices}
              ar={ar}
            />
            <SummaryChartCard
              title={ar ? "ملخص الإيرادات" : "Earning Summary"}
              total={
                (summary?.overtimePay ?? 0) +
                Math.max(0, summary?.adjustments ?? 0)
              }
              slices={earningSlices}
              ar={ar}
              muted
            />
          </div>

          <div className="hr-card grid gap-2 p-4 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
            <Info
              label={ar ? "تاريخ الإصدار" : "Issue date"}
              value={fmtShortDate(data.issueDate ?? data.createdAt, ar)}
            />
            <Info
              label={ar ? "الموظفون" : "Employees"}
              value={String(summary?.employeeCount ?? 0)}
            />
            <Info
              label={ar ? "الشركة" : "Company"}
              value={data.company?.nameEn ?? activeCompany?.nameEn ?? "—"}
            />
            <Info
              label="GOSI (ER)"
              value={money(summary?.gosiEmployer)}
            />
          </div>
        </div>
      ) : null}

      {tab === "payslips" ? (
        <EntityDataTable
          title={ar ? "كشوف الرواتب" : "Payslips"}
          rows={data.items ?? []}
          rowKey={(r) => r.id}
          emptyTitle={ar ? "لا بنود بعد — احسب المسير أولاً" : "No items yet — calculate the run first"}
          columns={[
            {
              key: "e",
              header: ar ? "الموظف" : "Employee",
              render: (r) =>
                r.employee
                  ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                  : r.snapshot?.name ?? "—",
            },
            {
              key: "b",
              header: ar ? "أساسي" : "Basic",
              render: (r) => money(r.basicSalary),
            },
            {
              key: "a",
              header: ar ? "بدلات" : "Allowances",
              render: (r) =>
                money(
                  Number(r.housingAllowance) +
                    Number(r.transportAllowance) +
                    Number(r.otherAllowances),
                ),
            },
            {
              key: "d",
              header: ar ? "خصم" : "Deductions",
              render: (r) =>
                money(Number(r.deductions) + Number(r.gosiEmployee)),
            },
            {
              key: "n",
              header: ar ? "صافي" : "Net",
              render: (r) => (
                <span className="font-semibold text-[#1a73e8]">
                  {money(r.netPay)}
                </span>
              ),
            },
          ]}
        />
      ) : null}

      {tab === "excluded" ? (
        <div className="hr-card p-6 text-sm opacity-60">
          {ar
            ? "لا موظفون مستبعدون في هذا المسير."
            : "No excluded employees for this payroll."}
        </div>
      ) : null}

      {tab === "adjustments" ? (
        <AdjustmentsTab
          runId={id}
          periodYear={data.period?.year}
          periodMonth={data.period?.month}
          rows={data.adjustments ?? []}
          canRun={canRun}
          ar={ar}
          accessToken={accessToken}
          companyId={companyId}
          onChanged={reload}
        />
      ) : null}

      {tab === "gosi" ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Kpi
            label={ar ? "GOSI موظف" : "GOSI employee"}
            value={money(summary?.gosiEmployee)}
            hint={ar ? "خصم الموظف" : "Employee share"}
            valueClass="text-rose-600"
          />
          <Kpi
            label={ar ? "GOSI صاحب عمل" : "GOSI employer"}
            value={money(summary?.gosiEmployer)}
            hint={ar ? "حصة الشركة" : "Employer share"}
            valueClass="text-[#1a73e8]"
          />
          <EntityDataTable
            title="GOSI by employee"
            rows={data.items ?? []}
            rowKey={(r) => r.id}
            columns={[
              {
                key: "e",
                header: "Employee",
                render: (r) =>
                  r.employee
                    ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn}`
                    : "—",
              },
              {
                key: "ee",
                header: "Employee",
                render: (r) => money(r.gosiEmployee),
              },
              {
                key: "er",
                header: "Employer",
                render: (r) => money(r.gosiEmployer),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === "compare" ? (
        <div className="hr-card space-y-2 p-5 text-sm">
          <p className="font-semibold">
            {ar ? "مقارنة سريعة" : "Quick snapshot"}
          </p>
          <p>
            Gross {money(summary?.grossPay)} · Net {money(summary?.netPay)} ·
            Deductions {money(summary?.totalDeductions)}
          </p>
          <p className="text-[12px] opacity-55">
            {ar
              ? "مقارنة مع مسير سابق ستتوفر عند وجود فترة سابقة محسوبة."
              : "Period-over-period compare uses prior calculated runs when available."}
          </p>
          <Link href="/payroll" className="dash-chip">
            {ar ? "عرض كل المسيرات" : "Browse all payrolls"}
          </Link>
        </div>
      ) : null}

      {tab === "notes" ? (
        <div className="hr-card p-5 text-sm">
          <p className="font-semibold mb-2">{ar ? "ملاحظات" : "Notes"}</p>
          <p className="whitespace-pre-wrap opacity-80">
            {data.notes?.trim() ||
              (ar ? "لا ملاحظات على هذا المسير." : "No notes on this payroll.")}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  valueClass,
}: {
  label: string;
  value: string;
  hint: string;
  valueClass?: string;
}) {
  return (
    <div className="hr-card p-4">
      <p className="text-[12px] text-[var(--text-taupe)]">{label}</p>
      <p
        className={`mt-2 text-[22px] font-semibold tabular-nums ${valueClass ?? "text-[#071D27]"}`}
      >
        {value}
      </p>
      <p className="mt-1 text-[11px] text-[var(--text-muted)]">{hint}</p>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] opacity-50">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}

function SummaryChartCard({
  title,
  total,
  slices,
  ar,
  muted,
}: {
  title: string;
  total: number;
  slices: Array<{ label: string; amount: number; color: string }>;
  ar: boolean;
  muted?: boolean;
}) {
  const sum = slices.reduce((s, x) => s + x.amount, 0) || 1;
  let acc = 0;
  const gradient = slices
    .map((s) => {
      const start = (acc / sum) * 100;
      acc += s.amount;
      const end = (acc / sum) * 100;
      return `${s.color} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <div className="hr-card p-4">
      <h3 className="text-[14px] font-semibold">{title}</h3>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        <div
          className="relative h-28 w-28 shrink-0 rounded-full"
          style={{
            background: muted
              ? `conic-gradient(#cbd5e1 0% 100%)`
              : `conic-gradient(${gradient})`,
          }}
        >
          <div className="absolute inset-3 flex items-center justify-center rounded-full bg-white text-center">
            <div>
              <p className="text-[13px] font-semibold tabular-nums">
                {money(total)}
              </p>
            </div>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-2 text-[13px]">
          <table className="w-full">
            <thead>
              <tr className="text-[11px] uppercase opacity-45">
                <th className="py-1 text-start">{ar ? "النوع" : "Type"}</th>
                <th className="py-1 text-end">{ar ? "المبلغ" : "Amount"}</th>
              </tr>
            </thead>
            <tbody>
              {slices.map((s) => (
                <tr key={s.label} className="border-t border-[#071D27]/06">
                  <td className="py-1.5">
                    <span
                      className="me-2 inline-block h-2.5 w-2.5 rounded-full"
                      style={{ background: s.color }}
                    />
                    {s.label}
                  </td>
                  <td className="py-1.5 text-end tabular-nums">
                    {money(s.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function PayrollRunDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm opacity-60">Loading…</div>}>
      <PayrollDetailInner />
    </Suspense>
  );
}
