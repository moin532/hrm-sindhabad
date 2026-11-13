"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiGet, apiPatch } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import {
  BENEFIT_CATEGORIES,
  fieldClass,
  type BenefitPlan,
} from "../../../_lib/types";

export default function EditBenefitPlanPage() {
  const params = useParams();
  const id = String(params.id ?? "");
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite =
    can("payroll.run") || can("payroll.approve") || can("employees.update");

  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    if (!accessToken || !activeCompany || !id) return;
    setLoading(true);
    apiGet<BenefitPlan>(
      `/payroll/benefits/plans/${id}`,
      accessToken,
      activeCompany.id,
    )
      .then((p) => {
        setForm({
          code: p.code,
          nameEn: p.nameEn,
          nameAr: p.nameAr ?? "",
          category: p.category || "OTHER",
          employeeCost: String(Number(p.employeeCost) || 0),
          employerCost: String(Number(p.employerCost) || 0),
          payrollDeduct: p.payrollDeduct !== false,
          isActive: p.isActive,
        });
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load"),
      )
      .finally(() => setLoading(false));
  }, [accessToken, activeCompany, id]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany || !id) return;
    if (!form.nameEn.trim()) {
      setError(ar ? "الاسم مطلوب" : "Name is required");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiPatch(
        `/payroll/benefits/plans/${id}`,
        accessToken,
        {
          code: form.code.trim().toUpperCase(),
          nameEn: form.nameEn.trim(),
          nameAr: form.nameAr.trim() || null,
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
          title={ar ? "تعديل الخطة" : "Edit benefit plan"}
          description={ar ? "لا تملك صلاحية التعديل" : "No edit permission"}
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
        title={ar ? "تعديل خطة المزايا" : "Edit benefit plan"}
        description={
          ar
            ? "عدّل تفاصيل الخطة — صفحة التعديل منفصلة عن الإضافة."
            : "Update plan details — edit is separate from add."
        }
        actions={
          <Link href="/offers-benefits" className="dash-chip">
            {ar ? "رجوع للقائمة" : "Back to list"}
          </Link>
        }
      />

      {loading ? (
        <div className="hr-card p-5 text-sm opacity-60">
          {ar ? "جاري التحميل…" : "Loading…"}
        </div>
      ) : (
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
              className={`${fieldClass} opacity-80`}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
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
                  ? "حفظ التعديلات"
                  : "Save changes"}
            </button>
            <Link href="/offers-benefits" className="dash-chip">
              {ar ? "إلغاء" : "Cancel"}
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
