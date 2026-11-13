"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { DocumentUploadField } from "@/components/media/DocumentUploadField";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Emp = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
  status: string;
  probationEndDate?: string | null;
  department?: { nameEn: string } | null;
  probationReviews: Array<{ id: string; decision: string; rating?: number | null; feedback?: string | null }>;
};

type ProbationPayload = { company?: { nameEn: string; code: string } | null; items: Emp[] };

export default function ProbationReviewPage() {
  const params = useParams();
  const employeeId = String(params.employeeId ?? "");
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany } = useAuthStore();
  const { data, reload } = useCompanyApi<ProbationPayload | Emp[]>(
    "/recruitment/probation",
  );

  const rows: Emp[] = Array.isArray(data) ? data : (data?.items ?? []);
  const company = !Array.isArray(data) ? data?.company : null;
  const emp = useMemo(
    () => rows.find((r) => r.id === employeeId) ?? null,
    [rows, employeeId],
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    rating: "4",
    decision: "CONFIRM",
    feedback: "",
    letterUrl: "",
    letterName: "",
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !activeCompany || !employeeId) return;
    setBusy(true);
    setError(null);
    try {
      await apiPost(
        "/recruitment/probation/reviews",
        accessToken,
        {
          employeeId,
          rating: Number(form.rating),
          decision: form.decision,
          feedback: form.feedback,
          recommendation: form.decision,
        },
        activeCompany.id,
      );
      if (form.decision === "CONFIRM") {
        await apiPost(
          "/recruitment/probation/confirm",
          accessToken,
          {
            employeeId,
            notes: form.feedback,
            letterUrl: form.letterUrl || undefined,
          },
          activeCompany.id,
        );
      }
      if (form.decision === "EXTEND") {
        await apiPost(
          "/recruitment/probation/extend",
          accessToken,
          { employeeId, extensionDays: 30, reason: form.feedback },
          activeCompany.id,
        );
      }
      reload();
      router.push("/recruitment/probation");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        title={ar ? "مراجعة فترة التجربة" : "Probation review"}
        description={
          emp
            ? `${emp.employeeNumber} · ${emp.firstNameEn} ${emp.lastNameEn}`
            : ar
              ? "تفاصيل المراجعة منفصلة عن القائمة"
              : "Review details — separate from the list"
        }
        actions={
          <Link href="/recruitment/probation" className="dash-chip">
            {ar ? "رجوع للقائمة" : "Back to list"}
          </Link>
        }
      />

      {(company || activeCompany) && (
        <p className="text-[13px]">
          <span className="opacity-55">{ar ? "الشركة" : "Company"}: </span>
          <strong>
            {company?.nameEn ?? activeCompany?.nameEn ?? activeCompany?.code}
          </strong>
        </p>
      )}

      {!emp ? (
        <div className="hr-card p-4 text-sm opacity-70">
          {ar
            ? "الموظف غير موجود في قائمة التجربة الحالية."
            : "Employee not found on the current probation list."}
        </div>
      ) : (
        <form
          onSubmit={onSubmit}
          className="hr-card mx-auto max-w-xl space-y-4 p-5"
        >
          {error ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[var(--semantic-danger-fg)]">
              {error}
            </p>
          ) : null}

          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="opacity-55">{ar ? "القسم" : "Department"}</dt>
              <dd>{emp.department?.nameEn ?? "—"}</dd>
            </div>
            <div>
              <dt className="opacity-55">
                {ar ? "نهاية التجربة" : "Probation end"}
              </dt>
              <dd>
                {emp.probationEndDate
                  ? emp.probationEndDate.slice(0, 10)
                  : "—"}
              </dd>
            </div>
          </dl>

          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "التقييم" : "Rating"}
            </span>
            <input
              className={fieldClass}
              value={form.rating}
              onChange={(e) => setForm({ ...form, rating: e.target.value })}
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "القرار" : "Decision"}
            </span>
            <select
              className={fieldClass}
              value={form.decision}
              onChange={(e) => setForm({ ...form, decision: e.target.value })}
            >
              <option value="CONFIRM">CONFIRM</option>
              <option value="EXTEND">EXTEND (+30 days)</option>
              <option value="TERMINATE">TERMINATE (record only)</option>
              <option value="PENDING">PENDING</option>
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block opacity-70">
              {ar ? "الملاحظات" : "Feedback"}
            </span>
            <textarea
              className={`${fieldClass} min-h-[90px] py-2`}
              value={form.feedback}
              onChange={(e) => setForm({ ...form, feedback: e.target.value })}
            />
          </label>

          <DocumentUploadField
            label={ar ? "خطاب التثبيت / مرفق (PDF أو صورة)" : "Confirmation letter / attachment (PDF or image)"}
            value={form.letterUrl}
            fileName={form.letterName}
            ownerId={employeeId}
            onChange={(url, meta) =>
              setForm({
                ...form,
                letterUrl: url,
                letterName: meta?.originalName ?? "",
              })
            }
            hint={ar ? "ارفع من جهازك · PDF أو صورة · حتى 8MB" : "Upload from your device · PDF or image · max 8MB"}
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="dash-primary-btn rounded-[0.9rem] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] disabled:opacity-50"
            >
              {busy ? (ar ? "جاري الإرسال…" : "Submitting…") : ar ? "إرسال المراجعة" : "Submit review"}
            </button>
            <Link href="/recruitment/probation" className="dash-chip">
              {ar ? "إلغاء" : "Cancel"}
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
