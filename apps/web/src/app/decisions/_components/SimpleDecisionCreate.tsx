"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import {
  type DecisionConfig,
  fieldClass,
} from "../_lib/decision-config";

type Employee = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  basicSalary?: string | number | null;
};

type Dept = { id: string; nameEn: string; code: string };
type Branch = { id: string; nameEn: string };

export function SimpleDecisionCreate({ config }: { config: DecisionConfig }) {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite =
    can("decisions.write") || can("employees.update") || can("employees.write");
  const { data: employees } = useCompanyApi<Employee[]>(
    canWrite ? "/employees?status=ACTIVE" : null,
  );
  const { data: org } = useCompanyApi<{
    departments?: Dept[];
    branches?: Branch[];
  }>(config.code === "TRANSFER" ? "/organization/structure" : null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [reason, setReason] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [amount, setAmount] = useState("");
  const [details, setDetails] = useState({
    lateDuration: "01:00:00",
    remainingHours: "07:00:00",
    earlyCheckout: "00:00:00",
    attendanceDate: new Date().toISOString().slice(0, 10),
    basicSalary: "",
    housingAllowance: "",
    transportAllowance: "",
    jobTitleEn: "",
    grade: "",
    toDepartmentId: "",
    toBranchId: "",
    toManagerId: "",
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany || !employeeId) {
      setError(ar ? "اختر موظفاً" : "Select an employee");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const payloadDetails: Record<string, unknown> = { ...details };
      if (config.code === "ABSENT_LATE_DEDUCTION") {
        payloadDetails.reasonCode = reason || "Late";
      }
      if (config.code === "TERMINATE") {
        payloadDetails.lastWorkingDay = effectiveDate;
      }
      const created = await apiPost<{ id: string }>(
        "/decisions",
        accessToken,
        {
          decisionType: config.code,
          employeeId,
          reason: reason || undefined,
          effectiveDate,
          amount: amount ? Number(amount) : undefined,
          details: payloadDetails,
        },
        activeCompany.id,
      );
      router.push(`/decisions/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (!canWrite) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={ar ? config.addLabelAr : config.addLabelEn}
          description={ar ? "لا صلاحية" : "No permission"}
        />
        <Link href={`/decisions/${config.slug}`} className="dash-chip">
          {ar ? "رجوع" : "Back"}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          ar
            ? config.addLabelAr.replace(/^\+\s*/, "")
            : config.addLabelEn.replace(/^\+\s*/, "")
        }
        description={ar ? config.descriptionAr : config.descriptionEn}
        actions={
          <Link href={`/decisions/${config.slug}`} className="dash-chip">
            {ar ? "رجوع" : "Back"}
          </Link>
        }
      />

      <form
        onSubmit={onSubmit}
        className="hr-card mx-auto max-w-2xl space-y-4 p-5"
      >
        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[var(--semantic-danger-fg)]">
            {error}
          </p>
        ) : null}

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "الموظف" : "Employee"}
          </span>
          <select
            className={fieldClass}
            value={employeeId}
            onChange={(e) => {
              setEmployeeId(e.target.value);
              const emp = (employees ?? []).find((x) => x.id === e.target.value);
              if (emp?.basicSalary != null) {
                setDetails((d) => ({
                  ...d,
                  basicSalary: String(Number(emp.basicSalary) || ""),
                }));
              }
            }}
            required
          >
            <option value="">{ar ? "اختر موظفاً…" : "Select employee…"}</option>
            {(employees ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "تاريخ السريان / آخر يوم عمل" : "Effective / last working day"}
            </span>
            <input
              type="date"
              className={fieldClass}
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "السبب" : "Reason"}
            </span>
            <input
              className={fieldClass}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={ar ? "السبب" : "Reason"}
            />
          </label>
        </div>

        {config.code === "ABSENT_LATE_DEDUCTION" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              type="date"
              className={fieldClass}
              value={details.attendanceDate}
              onChange={(e) =>
                setDetails({ ...details, attendanceDate: e.target.value })
              }
            />
            <input
              className={fieldClass}
              value={details.lateDuration}
              onChange={(e) =>
                setDetails({ ...details, lateDuration: e.target.value })
              }
              placeholder="Late HH:MM:SS"
            />
            <input
              className={fieldClass}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={ar ? "مبلغ الخصم" : "Deduction amount"}
            />
          </div>
        ) : null}

        {config.code === "PROMOTION" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              className={fieldClass}
              value={details.basicSalary}
              onChange={(e) =>
                setDetails({ ...details, basicSalary: e.target.value })
              }
              placeholder="New basic salary"
            />
            <input
              className={fieldClass}
              value={details.housingAllowance}
              onChange={(e) =>
                setDetails({ ...details, housingAllowance: e.target.value })
              }
              placeholder="Housing"
            />
            <input
              className={fieldClass}
              value={details.transportAllowance}
              onChange={(e) =>
                setDetails({ ...details, transportAllowance: e.target.value })
              }
              placeholder="Transport"
            />
            <input
              className={fieldClass}
              value={details.jobTitleEn}
              onChange={(e) =>
                setDetails({ ...details, jobTitleEn: e.target.value })
              }
              placeholder="New job title"
            />
            <input
              className={fieldClass}
              value={details.grade}
              onChange={(e) =>
                setDetails({ ...details, grade: e.target.value })
              }
              placeholder="Grade"
            />
          </div>
        ) : null}

        {config.code === "TRANSFER" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <select
              className={fieldClass}
              value={details.toDepartmentId}
              onChange={(e) =>
                setDetails({ ...details, toDepartmentId: e.target.value })
              }
            >
              <option value="">To department</option>
              {(org?.departments ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} · {d.nameEn}
                </option>
              ))}
            </select>
            <select
              className={fieldClass}
              value={details.toBranchId}
              onChange={(e) =>
                setDetails({ ...details, toBranchId: e.target.value })
              }
            >
              <option value="">To branch</option>
              {(org?.branches ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nameEn}
                </option>
              ))}
            </select>
            <select
              className={fieldClass}
              value={details.toManagerId}
              onChange={(e) =>
                setDetails({ ...details, toManagerId: e.target.value })
              }
            >
              <option value="">To manager</option>
              {(employees ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employeeNumber} · {e.firstNameEn}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="submit"
            disabled={busy}
            className="dash-primary-btn rounded-[0.9rem] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] disabled:opacity-50"
          >
            {busy
              ? ar
                ? "جاري الإنشاء…"
                : "Creating…"
              : ar
                ? "إنشاء القرار"
                : "Create decision"}
          </button>
          <Link href={`/decisions/${config.slug}`} className="dash-chip">
            {ar ? "إلغاء" : "Cancel"}
          </Link>
        </div>
      </form>
    </div>
  );
}
