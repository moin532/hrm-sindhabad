"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Employee = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  status: string;
};

export default function StartProbationPage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite =
    can("employees.update") ||
    can("employees.write") ||
    can("recruitment.write");
  const { data: employees } = useCompanyApi<Employee[]>(
    canWrite ? "/employees?status=ACTIVE" : null,
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    employeeId: "",
    probationStartDate: new Date().toISOString().slice(0, 10),
    probationDays: "90",
    notes: "",
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany || !form.employeeId) return;
    setBusy(true);
    setError(null);
    try {
      await apiPost(
        "/recruitment/probation/start",
        accessToken,
        {
          employeeId: form.employeeId,
          probationStartDate: form.probationStartDate,
          probationDays: Number(form.probationDays) || 90,
          notes: form.notes || undefined,
        },
        activeCompany.id,
      );
      router.push(`/recruitment/probation/${form.employeeId}/review`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (!canWrite) {
    return (
      <div className="page-stack">
        <PageHeader title="Add to probation" description="No permission" />
        <Link href="/recruitment/probation" className="dash-chip">
          Back
        </Link>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "إضافة موظف للتجربة" : "Add employee to probation"}
        description={
          ar
            ? "صفحة منفصلة عن القائمة — عيّن تواريخ التجربة."
            : "Separate from the list — set probation dates."
        }
        actions={
          <Link href="/recruitment/probation" className="dash-chip">
            {ar ? "رجوع للقائمة" : "Back to list"}
          </Link>
        }
      />

      <form
        onSubmit={onSubmit}
        className="hr-card mx-auto max-w-xl space-y-4 p-5"
      >
        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[var(--semantic-danger-fg)]">
            {error}
          </p>
        ) : null}

        {activeCompany ? (
          <p className="text-[13px]">
            <span className="opacity-55">{ar ? "الشركة" : "Company"}: </span>
            <strong>{activeCompany.nameEn ?? activeCompany.code}</strong>
          </p>
        ) : null}

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "الموظف" : "Employee"}
          </span>
          <select
            className={fieldClass}
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
            required
          >
            <option value="">{ar ? "اختر…" : "Select…"}</option>
            {(employees ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn} ({e.status})
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "بداية التجربة" : "Start date"}
            </span>
            <input
              type="date"
              className={fieldClass}
              value={form.probationStartDate}
              onChange={(e) =>
                setForm({ ...form, probationStartDate: e.target.value })
              }
              required
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "المدة (أيام)" : "Duration (days)"}
            </span>
            <input
              className={fieldClass}
              type="number"
              min="1"
              value={form.probationDays}
              onChange={(e) =>
                setForm({ ...form, probationDays: e.target.value })
              }
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">{ar ? "ملاحظات" : "Notes"}</span>
          <textarea
            className={`${fieldClass} min-h-[80px] py-2`}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="dash-primary-btn rounded-[0.9rem] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] disabled:opacity-50"
          >
            {busy
              ? ar
                ? "جاري الحفظ…"
                : "Saving…"
              : ar
                ? "بدء التجربة"
                : "Start probation"}
          </button>
          <Link href="/recruitment/probation" className="dash-chip">
            {ar ? "إلغاء" : "Cancel"}
          </Link>
        </div>
      </form>
    </div>
  );
}
