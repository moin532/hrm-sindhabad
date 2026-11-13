"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiPost } from "@/lib/api";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import {
  fieldClass,
  type BenefitPlan,
  type EmployeeOption,
} from "../../_lib/types";

export default function EnrollBenefitPage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite =
    can("payroll.run") || can("payroll.approve") || can("employees.update");

  const { data: plans, loading: plansLoading } = useCompanyApi<BenefitPlan[]>(
    canWrite ? "/payroll/benefits/plans" : null,
  );
  const { data: employees, loading: empLoading } = useCompanyApi<
    EmployeeOption[]
  >(canWrite ? "/employees?status=ACTIVE" : null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    planId: "",
    employeeId: "",
    effectiveFrom: new Date().toISOString().slice(0, 10),
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany) return;
    if (!form.planId || !form.employeeId) {
      setError(
        ar ? "اختر الخطة والموظف" : "Select plan and employee",
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiPost(
        "/payroll/benefits/enroll",
        accessToken,
        {
          planId: form.planId,
          employeeId: form.employeeId,
          effectiveFrom: form.effectiveFrom,
        },
        activeCompany.id,
      );
      router.push("/offers-benefits?tab=enrollments");
      router.refresh();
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
          title={ar ? "تسجيل موظف" : "Enroll employee"}
          description={ar ? "لا تملك صلاحية" : "No permission"}
        />
        <Link href="/offers-benefits" className="dash-chip">
          {ar ? "رجوع" : "Back"}
        </Link>
      </div>
    );
  }

  const activePlans = (plans ?? []).filter((p) => p.isActive);
  const loading = plansLoading || empLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "تسجيل موظف في ميزة" : "Enroll employee in a benefit"}
        description={
          ar
            ? "اختر خطة وموظفاً — هذه الصفحة منفصلة عن إدارة الخطط."
            : "Pick a plan and employee — separate from plan create/edit."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/offers-benefits/plans/new" className="dash-chip">
              {ar ? "خطة جديدة" : "Add plan"}
            </Link>
            <Link
              href="/offers-benefits?tab=enrollments"
              className="dash-chip"
            >
              {ar ? "رجوع" : "Back"}
            </Link>
          </div>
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

        {loading ? (
          <p className="text-sm opacity-60">
            {ar ? "جاري التحميل…" : "Loading…"}
          </p>
        ) : null}

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "خطة المزايا" : "Benefit plan"}
          </span>
          <select
            className={fieldClass}
            value={form.planId}
            onChange={(e) => setForm({ ...form, planId: e.target.value })}
            required
          >
            <option value="">
              {ar ? "اختر خطة…" : "Select plan…"}
            </option>
            {activePlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.nameEn}
              </option>
            ))}
          </select>
          {activePlans.length === 0 && !plansLoading ? (
            <p className="mt-1 text-[12px] text-amber-700">
              {ar ? (
                <>
                  لا خطط نشطة.{" "}
                  <Link
                    href="/offers-benefits/plans/new"
                    className="underline"
                  >
                    أنشئ خطة أولاً
                  </Link>
                </>
              ) : (
                <>
                  No active plans.{" "}
                  <Link
                    href="/offers-benefits/plans/new"
                    className="underline"
                  >
                    Create a plan first
                  </Link>
                </>
              )}
            </p>
          ) : null}
        </label>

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
            <option value="">
              {ar ? "اختر موظفاً…" : "Select employee…"}
            </option>
            {(employees ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "ساري من" : "Effective from"}
          </span>
          <input
            className={fieldClass}
            type="date"
            value={form.effectiveFrom}
            onChange={(e) =>
              setForm({ ...form, effectiveFrom: e.target.value })
            }
            required
          />
        </label>

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="submit"
            disabled={busy || activePlans.length === 0}
            className="dash-primary-btn rounded-[0.9rem] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] disabled:opacity-50"
          >
            {busy
              ? ar
                ? "جاري التسجيل…"
                : "Enrolling…"
              : ar
                ? "تسجيل الموظف"
                : "Enroll employee"}
          </button>
          <Link
            href="/offers-benefits?tab=enrollments"
            className="dash-chip"
          >
            {ar ? "إلغاء" : "Cancel"}
          </Link>
        </div>
      </form>
    </div>
  );
}
