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

type Period = {
  id: string;
  label: string;
  year: number;
  month: number;
  status: string;
};

export default function NewPayrollPage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const canRun = can("payroll.run");
  const { data: periods } = useCompanyApi<Period[]>(
    canRun ? "/payroll/periods" : null,
  );
  const [periodId, setPeriodId] = useState("");
  const [runType, setRunType] = useState("REGULAR");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    setError(null);
    try {
      let pid = periodId;
      if (!pid) {
        const ensured = await apiPost<Period>(
          "/payroll/periods/ensure",
          accessToken,
          {},
          activeCompany.id,
        );
        pid = ensured.id;
      }
      const run = await apiPost<{ id: string }>(
        "/payroll/runs",
        accessToken,
        { periodId: pid, runType },
        activeCompany.id,
      );
      router.push(`/payroll/runs/${run.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (!canRun) {
    return (
      <div className="page-stack">
        <PageHeader title="Add payroll" description="No permission" />
        <Link href="/payroll" className="dash-chip">
          Back
        </Link>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "مسير رواتب جديد" : "Add payroll"}
        description={
          ar
            ? "إنشاء مسير لفترة — التفاصيل تفتح بعد الإنشاء."
            : "Create a run for a period — details open after create."
        }
        actions={
          <Link href="/payroll" className="dash-chip">
            {ar ? "رجوع" : "Back"}
          </Link>
        }
      />

      <form
        onSubmit={onSubmit}
        className="hr-card mx-auto max-w-lg space-y-4 p-5"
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
            {ar ? "الفترة" : "Period"}
          </span>
          <select
            className={fieldClass}
            value={periodId}
            onChange={(e) => setPeriodId(e.target.value)}
          >
            <option value="">
              {ar ? "الفترة المفتوحة الحالية" : "Current open period (auto)"}
            </option>
            {(periods ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} · {p.status}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "نوع المسير" : "Run type"}
          </span>
          <select
            className={fieldClass}
            value={runType}
            onChange={(e) => setRunType(e.target.value)}
          >
            <option value="REGULAR">General Payroll</option>
            <option value="OFF_CYCLE">Off-cycle</option>
            <option value="BONUS">Bonus</option>
            <option value="ADJUSTMENT">Adjustment</option>
            <option value="FINAL_SETTLEMENT">Final settlement</option>
          </select>
        </label>

        <div className="flex flex-wrap gap-2">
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
                ? "إنشاء المسير"
                : "Create payroll"}
          </button>
          <Link href="/payroll" className="dash-chip">
            {ar ? "إلغاء" : "Cancel"}
          </Link>
        </div>
      </form>
    </div>
  );
}
