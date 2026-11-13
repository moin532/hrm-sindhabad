"use client";

import { useEffect, useMemo, useState } from "react";
import { EntityModal } from "@/components/ui/EntityModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { apiPost } from "@/lib/api";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { money } from "../../_lib/payroll-ui";

type AdjRow = {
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
};

type Emp = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
};

type ModalKind =
  | null
  | "allowance"
  | "general"
  | "late"
  | "absent";

type Preview = {
  amount: number;
  packageDailyRate: number;
  packageMonthly: number;
  lateHourlyRate: number;
  formula: string;
};

export function AdjustmentsTab({
  runId,
  periodYear,
  periodMonth,
  rows,
  canRun,
  ar,
  accessToken,
  companyId,
  onChanged,
}: {
  runId: string;
  periodYear?: number;
  periodMonth?: number;
  rows: AdjRow[];
  canRun: boolean;
  ar: boolean;
  accessToken: string | null;
  companyId: string | null | undefined;
  onChanged: () => void;
}) {
  const { data: employees } = useCompanyApi<Emp[]>(
    canRun ? "/employees?status=ACTIVE" : null,
  );
  const [modal, setModal] = useState<ModalKind>(null);
  const [deductionOpen, setDeductionOpen] = useState(false);
  const [showOps, setShowOps] = useState<"included" | "pending">("included");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    amount: "",
    days: "1",
    hours: "1",
    notes: "",
    description: "",
  });
  const [preview, setPreview] = useState<Preview | null>(null);
  /** When true, preview refresh will not overwrite the Amount field. */
  const [amountEdited, setAmountEdited] = useState(false);

  const visible = useMemo(() => {
    const list = rows ?? [];
    if (showOps === "pending") {
      return list.filter((r) => r.status === "PENDING");
    }
    return list.filter((r) => r.status !== "CANCELLED");
  }, [rows, showOps]);

  const pendingCount = (rows ?? []).filter((r) => r.status === "PENDING").length;

  useEffect(() => {
    if (!modal || !form.employeeId || !accessToken || !companyId) {
      setPreview(null);
      return;
    }
    if (modal !== "absent" && modal !== "late") {
      setPreview(null);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      void (async () => {
        try {
          const body =
            modal === "absent"
              ? {
                  employeeId: form.employeeId,
                  code: "ABSENT",
                  days: Number(form.days) || 1,
                }
              : {
                  employeeId: form.employeeId,
                  code: "LATE",
                  hours: Number(form.hours) || 1,
                };
          const res = await apiPost<Preview>(
            "/payroll/adjustments/preview",
            accessToken,
            body,
            companyId,
          );
          if (cancelled) return;
          setPreview(res);
          if (!amountEdited) {
            setForm((f) => ({
              ...f,
              amount: String(res.amount ?? ""),
            }));
          }
        } catch {
          if (!cancelled) setPreview(null);
        }
      })();
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [
    modal,
    form.employeeId,
    form.days,
    form.hours,
    accessToken,
    companyId,
    amountEdited,
  ]);

  function openModal(kind: ModalKind) {
    setDeductionOpen(false);
    setForm({
      employeeId: "",
      amount: "",
      days: "1",
      hours: "1",
      notes: "",
      description: "",
    });
    setPreview(null);
    setAmountEdited(false);
    setModal(kind);
  }

  function onDaysOrHoursChange(field: "days" | "hours", value: string) {
    setAmountEdited(false);
    setForm((f) => ({ ...f, [field]: value }));
  }

  function onEmployeeChange(employeeId: string) {
    setAmountEdited(false);
    setForm((f) => ({ ...f, employeeId, amount: "" }));
  }

  async function submit() {
    if (!accessToken || !companyId || !form.employeeId) return;
    setBusy(true);
    try {
      if (modal === "allowance") {
        await apiPost(
          "/payroll/adjustments",
          accessToken,
          {
            employeeId: form.employeeId,
            adjType: "EARNING",
            code: "GENERAL",
            amount: Number(form.amount),
            description: form.description || form.notes || "General addition",
            notes: form.notes,
            runId,
            periodYear,
            periodMonth,
          },
          companyId,
        );
      } else if (modal === "general") {
        await apiPost(
          "/payroll/adjustments",
          accessToken,
          {
            employeeId: form.employeeId,
            adjType: "DEDUCTION",
            code: "GENERAL",
            amount: Number(form.amount),
            description: form.description || form.notes || "General deduction",
            notes: form.notes,
            runId,
            periodYear,
            periodMonth,
          },
          companyId,
        );
      } else if (modal === "absent") {
        const amount = Number(form.amount);
        await apiPost(
          "/payroll/adjustments",
          accessToken,
          {
            employeeId: form.employeeId,
            adjType: "DEDUCTION",
            code: "ABSENT",
            days: Number(form.days) || 1,
            autoCalculate: !(amount > 0),
            amount: amount > 0 ? amount : undefined,
            description:
              form.notes ||
              `Absent deduction · ${Number(form.days) || 1} day(s)`,
            runId,
            periodYear,
            periodMonth,
          },
          companyId,
        );
      } else if (modal === "late") {
        const amount = Number(form.amount);
        await apiPost(
          "/payroll/adjustments",
          accessToken,
          {
            employeeId: form.employeeId,
            adjType: "DEDUCTION",
            code: "LATE",
            hours: Number(form.hours) || 1,
            autoCalculate: !(amount > 0),
            amount: amount > 0 ? amount : undefined,
            description:
              form.notes ||
              `Late deduction · ${Number(form.hours) || 1} hour(s)`,
            runId,
            periodYear,
            periodMonth,
          },
          companyId,
        );
      }
      setModal(null);
      onChanged();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function cancelAdj(id: string) {
    if (!accessToken || !companyId) return;
    if (id.startsWith("att-")) {
      alert(
        ar
          ? "خصم الغياب من الحضور يُحدَّث بإعادة حساب المسير بعد تصحيح الحضور."
          : "Attendance absences update when you recalculate the run after fixing attendance.",
      );
      return;
    }
    if (!confirm(ar ? "إلغاء هذه التسوية؟" : "Cancel this adjustment?")) return;
    setBusy(true);
    try {
      await apiPost(
        `/payroll/adjustments/${id}/cancel`,
        accessToken,
        {},
        companyId,
      );
      onChanged();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const modalTitle =
    modal === "allowance"
      ? ar
        ? "إضافة — إضافات عامة"
        : "Add - General Additions"
      : modal === "general"
        ? ar
          ? "إضافة — خصومات عامة"
          : "Add - General Deductions"
        : modal === "absent"
          ? ar
            ? "إضافة — خصم غياب"
            : "Add - Absent Deduction"
          : modal === "late"
            ? ar
              ? "إضافة — خصم تأخير"
              : "Add - Late Deduction"
            : "";

  return (
    <div className="page-stack">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex flex-wrap gap-2">
          {canRun ? (
            <>
              <button
                type="button"
                className="rounded-lg bg-[#071D27] px-3 py-2 text-[12px] font-semibold text-white"
                onClick={() => openModal("allowance")}
              >
                {ar ? "إضافة بدل" : "Add Allowance"}
              </button>
              <div className="relative">
                <button
                  type="button"
                  className="rounded-lg bg-[#071D27] px-3 py-2 text-[12px] font-semibold text-white"
                  onClick={() => setDeductionOpen((v) => !v)}
                >
                  {ar ? "إضافة خصم ▾" : "Add Deduction ▾"}
                </button>
                {deductionOpen ? (
                  <div className="absolute start-0 z-20 mt-1 min-w-[200px] overflow-hidden rounded-lg border border-[#071D27]/10 bg-white shadow-lg">
                    {(
                      [
                        ["general", ar ? "خصومات عامة" : "General Deductions"],
                        ["late", ar ? "خصم تأخير" : "Late Deduction"],
                        ["absent", ar ? "خصم غياب" : "Absent Deduction"],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        className="block w-full px-3 py-2 text-start text-[13px] hover:bg-[#071D27]/08"
                        onClick={() => openModal(k)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
              showOps === "included"
                ? "bg-[#071D27] text-white"
                : "bg-[#071D27]/06 text-[var(--text-taupe)]"
            }`}
            onClick={() => setShowOps("included")}
          >
            {ar ? "العمليات المدرجة" : "Included Operations"}
          </button>
          <button
            type="button"
            className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
              showOps === "pending"
                ? "bg-[#071D27] text-white"
                : "bg-[#071D27]/06 text-[var(--text-taupe)]"
            }`}
            onClick={() => setShowOps("pending")}
          >
            {ar
              ? `عمليات قيد الإدراج (${pendingCount})`
              : `Operations To Be Included (${pendingCount})`}
          </button>
        </div>
      </div>

      <div className="hr-card overflow-hidden">
        <table className="w-full text-[13px]">
          <thead className="border-b border-[#071D27]/08 bg-[#071D27]/[0.02] text-start text-[11px] uppercase tracking-wide text-[var(--text-taupe)]">
            <tr>
              <th className="px-4 py-3 font-semibold">
                {ar ? "الموظف" : "Employee"}
              </th>
              <th className="px-4 py-3 font-semibold">
                {ar ? "السبب" : "Reason"}
              </th>
              <th className="px-4 py-3 font-semibold">{ar ? "التاريخ" : "Date"}</th>
              <th className="px-4 py-3 font-semibold">{ar ? "ملاحظات" : "Notes"}</th>
              <th className="px-4 py-3 font-semibold text-end">
                {ar ? "المبلغ" : "Amount"}
              </th>
              <th className="px-4 py-3 font-semibold text-end">
                {ar ? "إجراءات" : "Actions"}
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-[13px] opacity-55"
                >
                  {ar ? "لا تسويات مرتبطة" : "No linked adjustments"}
                </td>
              </tr>
            ) : (
              visible.map((r) => {
                const isDeduction = r.adjType === "DEDUCTION";
                const reason =
                  r.code === "ABSENT"
                    ? ar
                      ? "خصم غياب"
                      : "Absent Deduction"
                    : r.code === "LATE"
                      ? ar
                        ? "خصم تأخير"
                        : "Late Deduction"
                      : isDeduction
                        ? ar
                          ? "خصم"
                          : "Deduction"
                        : ar
                          ? "إضافة"
                          : "Addition";
                return (
                  <tr
                    key={r.id}
                    className="border-b border-[#071D27]/06 last:border-0"
                  >
                    <td className="px-4 py-3">
                      {r.employee
                        ? `${r.employee.firstNameEn} ${r.employee.lastNameEn?.charAt(0) ?? ""}.`
                        : "—"}
                      <div className="text-[11px] opacity-50">
                        {r.employee?.employeeNumber}
                        {r.source === "ATTENDANCE"
                          ? ar
                            ? " · من الحضور"
                            : " · from attendance"
                          : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">{reason}</td>
                    <td className="px-4 py-3">
                      {r.createdAt
                        ? new Date(r.createdAt).toLocaleDateString(
                            ar ? "ar-SA" : "en-GB",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            },
                          )
                        : "—"}
                    </td>
                    <td className="max-w-[280px] px-4 py-3 text-[12px] opacity-80">
                      {r.description || "—"}
                    </td>
                    <td
                      className={`px-4 py-3 text-end font-semibold tabular-nums ${
                        isDeduction ? "text-rose-600" : "text-[var(--semantic-success-fg)]"
                      }`}
                    >
                      {money(r.amount)}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        <StatusBadge status={r.status} />
                        {canRun &&
                        r.status !== "CANCELLED" &&
                        !r.id.startsWith("att-") ? (
                          <button
                            type="button"
                            disabled={busy}
                            className="rounded-md bg-rose-500/90 px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                            onClick={() => void cancelAdj(r.id)}
                          >
                            {ar ? "إلغاء" : "Cancel"}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="text-[12px] opacity-55">
        {ar
          ? "غياب الحضور يُخصم تلقائياً عند حساب المسير: (الراتب الشامل ÷ 30) × عدد أيام الغياب."
          : "Attendance ABSENT days deduct automatically on Calculate: (full package ÷ 30) × absent days."}
      </p>

      <EntityModal
        open={modal != null}
        onClose={() => setModal(null)}
        onSave={() => void submit()}
        busy={busy || !form.employeeId || !(Number(form.amount) > 0)}
        saveLabel={ar ? "+ إضافة" : "+ Add"}
        title={modalTitle}
      >
        <label className="block text-[12px] font-medium">
          {ar ? "الموظف *" : "Employee *"}
          <select
            className="mt-1 w-full rounded-lg border border-[#071D27]/15 px-3 py-2 text-[13px]"
            value={form.employeeId}
            onChange={(e) => onEmployeeChange(e.target.value)}
          >
            <option value="">{ar ? "اختر موظفاً" : "Choose employee"}</option>
            {(employees ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
              </option>
            ))}
          </select>
        </label>

        {modal === "absent" ? (
          <label className="block text-[12px] font-medium">
            {ar ? "أيام الغياب *" : "Absent days *"}
            <input
              type="number"
              min={1}
              step={1}
              className="mt-1 w-full rounded-lg border border-[#071D27]/15 px-3 py-2 text-[13px]"
              value={form.days}
              onChange={(e) => onDaysOrHoursChange("days", e.target.value)}
            />
          </label>
        ) : null}

        {modal === "late" ? (
          <label className="block text-[12px] font-medium">
            {ar ? "ساعات التأخير *" : "Late hours *"}
            <input
              type="number"
              min={0.25}
              step={0.25}
              className="mt-1 w-full rounded-lg border border-[#071D27]/15 px-3 py-2 text-[13px]"
              value={form.hours}
              onChange={(e) => onDaysOrHoursChange("hours", e.target.value)}
            />
          </label>
        ) : null}

        {modal === "absent" || modal === "late" ? (
          <div className="space-y-2">
            <div className="rounded-lg bg-[#071D27]/08 px-3 py-2 text-[12px]">
              {preview ? (
                <>
                  <p className="opacity-70">{preview.formula}</p>
                  <p className="mt-1 opacity-55">
                    {ar ? "الراتب الشامل" : "Package"}{" "}
                    {money(preview.packageMonthly)} ·{" "}
                    {ar ? "اليومي" : "daily"} {money(preview.packageDailyRate)}
                  </p>
                </>
              ) : (
                <p className="opacity-60">
                  {ar
                    ? "اختر موظفاً لحساب يوم الراتب تلقائياً"
                    : "Select an employee to auto-calculate the day rate"}
                </p>
              )}
            </div>
            <label className="block text-[12px] font-medium">
              {ar ? "المبلغ *" : "Amount *"}
              <div className="mt-1 flex gap-2">
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  className="w-full rounded-lg border border-[#071D27]/15 px-3 py-2 text-[13px] font-semibold tabular-nums text-[#1a73e8]"
                  value={form.amount}
                  onChange={(e) => {
                    setAmountEdited(true);
                    setForm((f) => ({ ...f, amount: e.target.value }));
                  }}
                />
                {preview && amountEdited ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-lg border border-[#1a73e8]/30 px-2 text-[11px] font-semibold text-[#1a73e8]"
                    onClick={() => {
                      setAmountEdited(false);
                      setForm((f) => ({
                        ...f,
                        amount: String(preview.amount ?? ""),
                      }));
                    }}
                  >
                    {ar ? "إعادة الحساب" : "Reset"}
                  </button>
                ) : null}
              </div>
              <p className="mt-1 text-[11px] opacity-50">
                {ar
                  ? "يُملأ تلقائياً من الراتب الشامل ÷ 30 — يمكن تعديله يدوياً"
                  : "Auto-filled from package ÷ 30 — you can edit the amount"}
              </p>
            </label>
          </div>
        ) : (
          <label className="block text-[12px] font-medium">
            {ar ? "المبلغ *" : "Amount *"}
            <input
              type="number"
              min={0}
              step={0.01}
              className="mt-1 w-full rounded-lg border border-[#071D27]/15 px-3 py-2 text-[13px]"
              value={form.amount}
              onChange={(e) =>
                setForm((f) => ({ ...f, amount: e.target.value }))
              }
            />
          </label>
        )}

        <label className="block text-[12px] font-medium">
          {ar ? "ملاحظات" : "Notes"}
          <textarea
            className="mt-1 w-full rounded-lg border border-[#071D27]/15 px-3 py-2 text-[13px]"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          />
        </label>
      </EntityModal>
    </div>
  );
}
