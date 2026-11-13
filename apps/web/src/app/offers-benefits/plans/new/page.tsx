"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { BENEFIT_CATEGORIES, fieldClass } from "../../_lib/types";

export default function NewBenefitPlanPage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite =
    can("payroll.run") || can("payroll.approve") || can("employees.update");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    nameEn: "",
    nameAr: "",
    category: "MEDICAL",
    employeeCost: "0",
    employerCost: "0",
    payrollDeduct: true,
    isActive: true,
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany) return;
    if (!form.code.trim() || !form.nameEn.trim()) {
      setError(ar ? "الرمز والاسم مطلوبان" : "Code and name are required");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiPost(
        "/payroll/benefits/plans",
        accessToken,
        {
          code: form.code.trim().toUpperCase(),
          nameEn: form.nameEn.trim(),
          nameAr: form.nameAr.trim() || undefined,
          category: form.category,
          employeeCost: Number(form.employeeCost) || 0,
          employerCost: Number(form.employerCost) || 0,
          payrollDeduct: form.payrollDeduct,
          isActive: form.isActive,
        },
        activeCompany.id,
      );
      router.push("/offers-benefits");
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
          title={ar ? "خطة جديدة" : "Add benefit plan"}
          description={ar ? "لا تملك صلاحية الإنشاء" : "No create permission"}
        />
        <Link href="/offers-benefits" className="dash-chip">
          {ar ? "رجوع" : "Back"}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "خطة مزايا جديدة" : "Add benefit plan"}
        description={
          ar
            ? "أنشئ خطة مزايا جديدة — الصفحة خاصة بالإضافة فقط."
            : "Create a new benefit plan — this page is for add only."
        }
        actions={
          <Link href="/offers-benefits" className="dash-chip">
            {ar ? "رجوع للقائمة" : "Back to list"}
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
          <span className="mb-1 block opacity-70">{ar ? "الرمز" : "Code"}</span>
          <input
            className={fieldClass}
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            placeholder="MED"
            required
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "الاسم (إنجليزي)" : "Name (English)"}
          </span>
          <input
            className={fieldClass}
            value={form.nameEn}
            onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            placeholder="Medical Insurance"
            required
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "الاسم (عربي)" : "Name (Arabic)"}
          </span>
          <input
            className={fieldClass}
            value={form.nameAr}
            onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
            placeholder="تأمين طبي"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "الفئة" : "Category"}
          </span>
          <select
            className={fieldClass}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {BENEFIT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "خصم الموظف" : "Employee cost"}
            </span>
            <input
              className={fieldClass}
              type="number"
              min="0"
              step="0.01"
              value={form.employeeCost}
              onChange={(e) =>
                setForm({ ...form, employeeCost: e.target.value })
              }
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "تكلفة الشركة" : "Employer cost"}
            </span>
            <input
              className={fieldClass}
              type="number"
              min="0"
              step="0.01"
              value={form.employerCost}
              onChange={(e) =>
                setForm({ ...form, employerCost: e.target.value })
              }
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.payrollDeduct}
              onChange={(e) =>
                setForm({ ...form, payrollDeduct: e.target.checked })
              }
            />
            {ar ? "خصم من الراتب" : "Payroll deduct"}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) =>
                setForm({ ...form, isActive: e.target.checked })
              }
            />
            {ar ? "نشط" : "Active"}
          </label>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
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
                ? "إنشاء الخطة"
                : "Create plan"}
          </button>
          <Link href="/offers-benefits" className="dash-chip">
            {ar ? "إلغاء" : "Cancel"}
          </Link>
        </div>
      </form>
    </div>
  );
}
