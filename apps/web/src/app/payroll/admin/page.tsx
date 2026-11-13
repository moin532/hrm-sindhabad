"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Building2,
  Gift,
  HandCoins,
  LayoutDashboard,
  Percent,
  RefreshCw,
  Shield,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { FolderTabs } from "@/components/ui/FolderTabs";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiGet, apiPost } from "@/lib/api";
import { API_BASE } from "@/lib/api-base";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";
import { PayrollAdminPanels } from "../PayrollAdminPanels";

type Period = {
  id: string;
  label: string;
  year: number;
  month: number;
  status: string;
  runs?: Array<{ id: string; status: string; createdAt: string }>;
};

type RunItem = {
  basicSalary?: string | number;
  housingAllowance?: string | number;
  transportAllowance?: string | number;
  overtimePay?: string | number;
  deductions?: string | number;
  gosiEmployee?: string | number;
  netPay: string | number;
  employee?: {
    employeeNumber?: string;
    firstNameEn?: string;
    lastNameEn?: string;
  } | null;
  snapshot?: { name?: string; employeeNumber?: string } | null;
  _key?: string;
};

type Run = {
  id: string;
  status: string;
  createdAt: string;
  periodId?: string;
  period?: Period | null;
  items?: RunItem[];
  wageFiles?: Array<{ id: string; format: string }>;
};

type Employee = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
};

type EosRow = {
  id: string;
  lastWorkingDay: string;
  yearsOfService: number | string;
  eosAmount: string | number;
  netPayable: string | number;
  createdAt: string;
  employee?: {
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
  } | null;
};

const STEPS = ["DRAFT", "CALCULATED", "APPROVED", "LOCKED"] as const;

function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function empLabel(item: RunItem) {
  if (item.employee?.firstNameEn || item.employee?.lastNameEn) {
    return `${item.employee.employeeNumber ?? ""} · ${item.employee.firstNameEn ?? ""} ${item.employee.lastNameEn ?? ""}`.trim();
  }
  if (item.snapshot?.name) {
    return `${item.snapshot.employeeNumber ?? ""} · ${item.snapshot.name}`.trim();
  }
  return "—";
}

function stepIndex(status?: string | null) {
  const i = STEPS.indexOf((status as (typeof STEPS)[number]) ?? "DRAFT");
  return i < 0 ? 0 : i;
}

function pickPrimaryRun(periodRuns: Run[]): Run | null {
  if (!periodRuns.length) return null;
  const rank = (s: string) => {
    if (s === "LOCKED" || s === "CLOSED") return 4;
    if (s === "APPROVED") return 3;
    if (s === "CALCULATED" || s === "IN_REVIEW") return 2;
    if (s === "DRAFT") return 1;
    return 0;
  };
  return [...periodRuns].sort((a, b) => {
    const d = rank(b.status) - rank(a.status);
    if (d !== 0) return d;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  })[0];
}

const SECTIONS = [
  "overview",
  "structures",
  "compensation",
  "revisions",
  "gosi",
  "loans",
  "benefits",
  "analytics",
  "eos",
] as const;

function PayrollInner() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const router = useRouter();
  const search = useSearchParams();
  const runId = search.get("run");
  const sectionParam = search.get("section");
  const { accessToken, can } = useAuthStore();
  const canRun = can("payroll.run");
  const canApprove = can("payroll.approve");

  const { data: periods, reload: reloadPeriods } = useCompanyApi<Period[]>("/payroll/periods");
  const { data: runs, loading, error, reload, companyId } = useCompanyApi<Run[]>("/payroll/runs");
  const { data: eosRows, reload: reloadEos } = useCompanyApi<EosRow[]>("/payroll/eos");

  const [section, setSection] = useState<(typeof SECTIONS)[number]>("overview");
  const [periodId, setPeriodId] = useState<string>("");
  const [active, setActive] = useState<Run | null>(null);
  const [busy, setBusy] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [confirmLock, setConfirmLock] = useState(false);
  const [showEos, setShowEos] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [eosForm, setEosForm] = useState({ employeeId: "", lastWorkingDay: "" });
  const [eosBusy, setEosBusy] = useState(false);

  useEffect(() => {
    if (
      sectionParam &&
      (SECTIONS as readonly string[]).includes(sectionParam)
    ) {
      setSection(sectionParam as (typeof SECTIONS)[number]);
    }
  }, [sectionParam]);

  useEffect(() => {
    if (section === "eos") setShowEos(true);
  }, [section]);

  function goSection(next: (typeof SECTIONS)[number]) {
    setSection(next);
    const params = new URLSearchParams(search.toString());
    params.set("section", next);
    if (next !== "overview") params.delete("run");
    router.replace(`/payroll/admin?${params.toString()}`);
  }

  const sortedPeriods = useMemo(() => {
    return [...(periods ?? [])].sort((a, b) =>
      a.year !== b.year ? b.year - a.year : b.month - a.month,
    );
  }, [periods]);

  useEffect(() => {
    if (!sortedPeriods.length) return;
    if (periodId && sortedPeriods.some((p) => p.id === periodId)) return;
    const open = sortedPeriods.find((p) => p.status === "OPEN") ?? sortedPeriods[0];
    setPeriodId(open.id);
  }, [sortedPeriods, periodId]);

  const periodRuns = useMemo(() => {
    if (!periodId) return [];
    return (runs ?? []).filter(
      (r) => r.period?.id === periodId || r.periodId === periodId,
    );
  }, [runs, periodId]);

  const selectedPeriod = sortedPeriods.find((p) => p.id === periodId) ?? null;

  async function loadRun(id: string) {
    if (!accessToken || !companyId) return null;
    const full = await apiGet<Run>(`/payroll/runs/${id}`, accessToken, companyId);
    setActive(full);
    if (full.period?.id) setPeriodId(full.period.id);
    router.replace(`/payroll/admin?run=${full.id}`);
    return full;
  }

  useEffect(() => {
    let cancelled = false;
    async function sync() {
      setPageError(null);
      if (!accessToken || !companyId) return;
      try {
        if (runId) {
          const full = await apiGet<Run>(`/payroll/runs/${runId}`, accessToken, companyId);
          if (cancelled) return;
          setActive(full);
          if (full.period?.id) setPeriodId(full.period.id);
          return;
        }
        if (!periodId) return;
        const primary = pickPrimaryRun(
          (runs ?? []).filter((r) => r.period?.id === periodId || r.periodId === periodId),
        );
        if (!primary) {
          setActive(null);
          return;
        }
        const full = await apiGet<Run>(`/payroll/runs/${primary.id}`, accessToken, companyId);
        if (!cancelled) setActive(full);
      } catch (err) {
        if (!cancelled) {
          setPageError(err instanceof Error ? err.message : "Unable to load payroll");
          setActive(null);
        }
      }
    }
    sync();
    return () => {
      cancelled = true;
    };
  }, [runId, periodId, accessToken, companyId, runs]);

  const totals = useMemo(() => {
    const items = active?.items ?? [];
    const employeeCount = items.length;
    const net = items.reduce((sum, i) => sum + Number(i.netPay ?? 0), 0);
    const deductions = items.reduce((sum, i) => sum + Number(i.deductions ?? 0), 0);
    const gosi = items.reduce((sum, i) => sum + Number(i.gosiEmployee ?? 0), 0);
    return { employeeCount, net, deductions, gosi };
  }, [active]);

  async function ensurePeriodAndOpen() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    setPageError(null);
    try {
      let pid = periodId || selectedPeriod?.id;
      if (!pid) {
        const ensured = await apiPost<Period>(
          "/payroll/periods/ensure",
          accessToken,
          {},
          companyId,
        );
        pid = ensured.id;
        reloadPeriods();
        setPeriodId(pid);
      }
      const created = await apiPost<Run>(
        "/payroll/runs",
        accessToken,
        { periodId: pid },
        companyId,
      );
      reload();
      await loadRun(created.id);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Could not open payroll");
    } finally {
      setBusy(false);
    }
  }

  async function act(
    action: "calculate" | "approve" | "lock" | "review" | "export" | "close",
  ) {
    if (!accessToken || !companyId || !active) return;
    setBusy(true);
    setPageError(null);
    try {
      await apiPost(`/payroll/runs/${active.id}/${action}`, accessToken, {}, companyId);
      reload();
      await loadRun(active.id);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
      setConfirmLock(false);
    }
  }

  async function downloadAccounting() {
    if (!accessToken || !companyId || !active) return;
    setBusy(true);
    try {
      const data = await apiGet<Record<string, unknown>>(
        `/payroll/runs/${active.id}/accounting-export`,
        accessToken,
        companyId,
      );
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `payroll-journal-${active.period?.label ?? active.id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Accounting export failed");
    } finally {
      setBusy(false);
    }
  }

  async function downloadWps() {
    if (!accessToken || !companyId || !active) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/payroll/runs/${active.id}/wps`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-Company-Id": companyId,
        },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? "WPS download failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wps-${active.period?.label ?? active.id}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "WPS download failed");
    } finally {
      setBusy(false);
    }
  }

  async function ensureEmployees() {
    if (!accessToken || !companyId || employees.length) return;
    const rows = await apiGet<Employee[]>("/employees?status=ACTIVE", accessToken, companyId);
    setEmployees(rows);
    if (rows[0] && !eosForm.employeeId) {
      setEosForm((f) => ({ ...f, employeeId: rows[0].id }));
    }
  }

  async function submitEos() {
    if (!accessToken || !companyId) return;
    if (!eosForm.employeeId || !eosForm.lastWorkingDay) {
      alert(ar ? "اختر الموظف وآخر يوم عمل" : "Select employee and last working day");
      return;
    }
    setEosBusy(true);
    try {
      await apiPost("/payroll/eos", accessToken, eosForm, companyId);
      reloadEos();
    } catch (err) {
      alert(err instanceof Error ? err.message : "EOS calculation failed");
    } finally {
      setEosBusy(false);
    }
  }

  const currentStep = stepIndex(active?.status);
  const wpsReady =
    active?.status === "LOCKED" || (active?.wageFiles?.length ?? 0) > 0;

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "الرواتب" : "Payroll"}
        description={
          ar
            ? "اختر فترة الراتب، ثم نفّذ خطوة واحدةحدة: حساب → اعتماد → قفل وتصدير WPS."
            : "Pick a pay period, then complete one clear flow: Calculate → Approve → Lock & WPS."
        }
        primaryAction={
          canRun
            ? {
                label: active
                  ? ar
                    ? "فتح / متابعة الفترة"
                    : "Open / Continue Period"
                  : ar
                    ? "بدء رواتب الفترة"
                    : "Start Period Payroll",
                onClick: ensurePeriodAndOpen,
                disabled: busy,
              }
            : undefined
        }
      />

      <FolderTabs
        layoutGroup="payroll-admin"
        value={section}
        onChange={(id) => goSection(id as (typeof SECTIONS)[number])}
        tabs={(
          [
            ["overview", ar ? "نظرة عامة" : "Overview", LayoutDashboard],
            ["structures", ar ? "الهياكل" : "Structures", Building2],
            ["compensation", ar ? "التعويضات" : "Compensation", Wallet],
            ["revisions", ar ? "المراجعات" : "Revisions", RefreshCw],
            ["gosi", "GOSI", Shield],
            ["loans", ar ? "السلف" : "Loans", HandCoins],
            ["benefits", ar ? "المزايا" : "Benefits", Gift],
            ["analytics", ar ? "التحليلات" : "Analytics", BarChart3],
            ["eos", ar ? "نهاية الخدمة" : "End Of Service", Percent],
          ] as const
        ).map(([id, label, Icon]) => ({
          id,
          label,
          icon: <Icon size={15} strokeWidth={1.7} />,
        }))}
      >
      {(error || pageError) && (
        <div className="hr-card p-4 text-[13px] text-[var(--semantic-danger-fg)]">{pageError || error}</div>
      )}

      {section !== "overview" && section !== "eos" ? (
        <PayrollAdminPanels
          initialTab={
            section === "structures"
              ? "structures"
              : section === "compensation"
                ? "compensation"
                : section === "revisions"
                  ? "revisions"
                  : section === "gosi"
                    ? "gosi"
                    : section === "loans"
                      ? "loans"
                      : section === "benefits"
                        ? "benefits"
                        : "analytics"
          }
        />
      ) : null}

      {section === "overview" || section === "eos" ? (
      <>
      {/* Period picker */}
      <section className="hr-card space-y-3 p-4">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
          {ar ? "فترة الراتب" : "Pay period"}
        </p>
        {sortedPeriods.length ? (
          <SegmentedControl
            ariaLabel={ar ? "فترة الراتب" : "Pay period"}
            value={periodId}
            onChange={(id) => {
              setPeriodId(id);
              router.replace("/payroll");
              setActive(null);
            }}
            items={sortedPeriods.map((p) => ({
              id: p.id,
              label: `${p.label} · ${p.status}`,
            }))}
          />
        ) : (
          <p className="text-sm text-[var(--text-taupe)]">
            {ar
              ? "لا فترات بعد — ابدأ الرواتب لإنشاء الفترة الحالية."
              : "No periods yet — start payroll to create the current month."}
          </p>
        )}
      </section>

      {/* Workflow + summary */}
      <section className="hr-card space-y-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#071D27]">
              {selectedPeriod
                ? ar
                  ? `رواتب ${selectedPeriod.label}`
                  : `Payroll ${selectedPeriod.label}`
                : ar
                  ? "اختر فترة"
                  : "Select a period"}
            </h2>
            <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
              {active
                ? ar
                  ? `تشغيل واحد لهذه الفترة · الحالة: ${active.status}`
                  : `One run for this period · Status: ${active.status}`
                : ar
                  ? "لا يوجد تشغيل نشط لهذه الفترة بعد."
                  : "No active run for this period yet."}
            </p>
          </div>
          {active ? <StatusBadge status={active.status} /> : null}
        </div>

        <ol className="grid gap-2 sm:grid-cols-4">
          {STEPS.map((step, idx) => {
            const done = currentStep > idx || active?.status === "LOCKED";
            const current = currentStep === idx && active?.status !== "LOCKED";
            return (
              <li
                key={step}
                className={`rounded-xl border px-3 py-3 text-[12px] ${
                  done
                    ? "border-[var(--semantic-success)] bg-[var(--semantic-success-bg)] text-[var(--semantic-success-fg)]"
                    : current
                      ? "border-[#071D27]/25 bg-[#071D27]/[0.03] text-[#071D27]"
                      : "border-black/5 text-[var(--text-muted)]"
                }`}
              >
                <span className="font-semibold">
                  {idx + 1}.{" "}
                  {ar
                    ? ({ DRAFT: "مسودة", CALCULATED: "حساب", APPROVED: "اعتماد", LOCKED: "قفل + WPS" } as const)[
                        step
                      ]
                    : ({ DRAFT: "Draft", CALCULATED: "Calculate", APPROVED: "Approve", LOCKED: "Lock + WPS" } as const)[
                        step
                      ]}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-black/5 p-4">
            <p className="label-caps">{ar ? "الموظفون" : "Employees paid"}</p>
            <p className="mt-2 text-[22px] font-semibold text-[#071D27]">
              {loading && !active ? "…" : totals.employeeCount}
            </p>
          </div>
          <div className="rounded-xl border border-black/5 p-4">
            <p className="label-caps">{ar ? "صافي الرواتب" : "Total net pay"}</p>
            <p className="mt-2 text-[22px] font-semibold text-[#071D27]">
              {money(totals.net)} <span className="text-[12px] font-normal opacity-60">SAR</span>
            </p>
          </div>
          <div className="rounded-xl border border-black/5 p-4">
            <p className="label-caps">{ar ? "الخصومات" : "Deductions"}</p>
            <p className="mt-2 text-[22px] font-semibold text-[#071D27]">{money(totals.deductions)}</p>
          </div>
          <div className="rounded-xl border border-black/5 p-4">
            <p className="label-caps">{ar ? "تأمينات الموظفين" : "Employee GOSI"}</p>
            <p className="mt-2 text-[22px] font-semibold text-[#071D27]">{money(totals.gosi)}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {!active && canRun ? (
            <button
              type="button"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              disabled={busy || !periodId}
              onClick={ensurePeriodAndOpen}
            >
              {ar ? "إنشاء تشغيل الفترة" : "Create period run"}
            </button>
          ) : null}
          {active && canRun && active.status === "DRAFT" ? (
            <button
              type="button"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              disabled={busy}
              onClick={() => act("calculate")}
            >
              {ar ? "حساب الرواتب" : "Calculate payroll"}
            </button>
          ) : null}
          {active && canRun && active.status === "CALCULATED" ? (
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={() => act("review")}
            >
              {ar ? "إرسال للمراجعة" : "Submit for review"}
            </button>
          ) : null}
          {active &&
          canApprove &&
          (active.status === "CALCULATED" || active.status === "IN_REVIEW") ? (
            <button
              type="button"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              disabled={busy}
              onClick={() => act("approve")}
            >
              {ar ? "اعتماد" : "Approve"}
            </button>
          ) : null}
          {active && canRun && active.status === "APPROVED" ? (
            <button
              type="button"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              disabled={busy}
              onClick={() => setConfirmLock(true)}
            >
              {ar ? "قفل الفترة" : "Lock period"}
            </button>
          ) : null}
          {active && wpsReady ? (
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={downloadWps}
            >
              {ar ? "تحميل WPS" : "Download WPS"}
            </button>
          ) : null}
          {active &&
          (active.status === "LOCKED" ||
            active.status === "EXPORTED" ||
            active.status === "CLOSED") ? (
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={downloadAccounting}
            >
              {ar ? "تصدير محاسبي" : "Accounting export"}
            </button>
          ) : null}
          {active && canRun && active.status === "LOCKED" ? (
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={() => act("export")}
            >
              {ar ? "تأكيد التصدير" : "Mark exported"}
            </button>
          ) : null}
          {active &&
          canApprove &&
          (active.status === "LOCKED" || active.status === "EXPORTED") ? (
            <button
              type="button"
              className="dash-chip"
              disabled={busy}
              onClick={() => act("close")}
            >
              {ar ? "إغلاق الفترة" : "Close period"}
            </button>
          ) : null}
          {periodRuns.length > 1 ? (
            <p className="self-center text-[11px] text-amber-800">
              {ar
                ? `ملاحظة: توجد ${periodRuns.length} محاولات قديمة لنفس الفترة — نعرض التشغيل الأساسي فقط.`
                : `Note: ${periodRuns.length} older attempts exist for this period — showing the primary run only.`}
            </p>
          ) : null}
        </div>
      </section>

      {/* Payslip lines — the actual payroll view */}
      <EntityDataTable
        title={ar ? "تفاصيل قسائم الرواتب" : "Payslip lines"}
        loading={loading && !active}
        rows={(active?.items ?? []).map((item, idx) => ({ ...item, _key: String(idx) }))}
        rowKey={(r) => r._key ?? "0"}
        emptyTitle={
          active?.status === "DRAFT"
            ? ar
              ? "اضغط «حساب الرواتب» لإنشاء البنود"
              : "Click Calculate payroll to generate lines"
            : ar
              ? "لا بنود لهذه الفترة"
              : "No payslip lines for this period"
        }
        columns={[
          {
            key: "emp",
            header: ar ? "الموظف" : "Employee",
            render: (r) => empLabel(r),
          },
          {
            key: "basic",
            header: ar ? "أساسي" : "Basic",
            render: (r) => money(r.basicSalary),
          },
          {
            key: "house",
            header: ar ? "سكن" : "Housing",
            render: (r) => money(r.housingAllowance),
          },
          {
            key: "trans",
            header: ar ? "مواصلات" : "Transport",
            render: (r) => money(r.transportAllowance),
          },
          {
            key: "ot",
            header: ar ? "إضافي" : "OT",
            render: (r) => money(r.overtimePay),
          },
          {
            key: "ded",
            header: ar ? "خصم" : "Deduct",
            render: (r) => money(r.deductions),
          },
          {
            key: "gosi",
            header: "GOSI",
            render: (r) => money(r.gosiEmployee),
          },
          {
            key: "net",
            header: ar ? "الصافي" : "Net",
            render: (r) => <strong>{money(r.netPay)}</strong>,
          },
        ]}
      />

      {/* EOS secondary */}
      <section className="hr-card p-5">
        <button
          type="button"
          className="flex w-full items-center justify-between text-start"
          onClick={() => setShowEos((v) => !v)}
        >
          <div>
            <h3 className="text-[14px] font-semibold text-[#071D27]">
              {ar ? "مكافأة نهاية الخدمة (اختياري)" : "End of service / EOS (optional)"}
            </h3>
            <p className="mt-1 text-[12px] text-[var(--text-taupe)]">
              {ar
                ? "تسوية منفصلة عن دورة الرواتب الشهرية."
                : "Separate final settlement — not part of the monthly payroll steps."}
            </p>
          </div>
          <span className="dash-chip">{showEos ? (ar ? "إخفاء" : "Hide") : ar ? "إظهار" : "Show"}</span>
        </button>

        {showEos ? (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                className={fieldClass}
                value={eosForm.employeeId}
                onFocus={ensureEmployees}
                onClick={ensureEmployees}
                onChange={(e) => setEosForm({ ...eosForm, employeeId: e.target.value })}
              >
                <option value="">{ar ? "اختر موظفاً" : "Select employee"}</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
                  </option>
                ))}
              </select>
              <input
                type="date"
                className={fieldClass}
                value={eosForm.lastWorkingDay}
                onChange={(e) => setEosForm({ ...eosForm, lastWorkingDay: e.target.value })}
              />
              <button
                type="button"
                className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
                disabled={eosBusy}
                onClick={submitEos}
              >
                {eosBusy ? "…" : ar ? "حساب EOS" : "Calculate EOS"}
              </button>
            </div>
            <EntityDataTable
              rows={eosRows ?? []}
              rowKey={(r) => r.id}
              emptyTitle={ar ? "لا تسويات" : "No EOS settlements yet"}
              columns={[
                {
                  key: "emp",
                  header: ar ? "الموظف" : "Employee",
                  render: (r) =>
                    r.employee
                      ? `${r.employee.employeeNumber} · ${r.employee.firstNameEn} ${r.employee.lastNameEn}`
                      : "—",
                },
                {
                  key: "lwd",
                  header: ar ? "آخر يوم" : "Last day",
                  render: (r) => String(r.lastWorkingDay).slice(0, 10),
                },
                {
                  key: "years",
                  header: ar ? "سنوات" : "Years",
                  render: (r) => String(r.yearsOfService),
                },
                {
                  key: "eos",
                  header: ar ? "المستحق" : "EOS",
                  render: (r) => money(r.eosAmount),
                },
                {
                  key: "net",
                  header: ar ? "الصافي" : "Net",
                  render: (r) => money(r.netPayable),
                },
              ]}
            />
          </div>
        ) : null}
      </section>
      </>
      ) : null}
      </FolderTabs>

      <ConfirmDialog
        open={confirmLock}
        title={ar ? "قفل فترة الرواتب؟" : "Lock this payroll period?"}
        message={
          ar
            ? "القفل نهائي. سيتم إصدار القسائم وملف WPS ولن يمكن إعادة الحساب."
            : "Locking is final. Payslips and WPS will be generated and this period cannot be recalculated."
        }
        confirmLabel={ar ? "قفل" : "Lock"}
        onCancel={() => setConfirmLock(false)}
        onConfirm={() => act("lock")}
      />
    </div>
  );
}

export default function PayrollPage() {
  return (
    <Suspense fallback={<div className="hr-card p-6 text-[13px] text-[var(--text-muted)]">Loading…</div>}>
      <PayrollInner />
    </Suspense>
  );
}
