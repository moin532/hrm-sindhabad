"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { DocumentUploadField } from "@/components/media/DocumentUploadField";
import { ImageUploadField } from "@/components/media/ImageUploadField";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Employee = {
  id: string;
  employeeNumber: string;
  firstNameEn: string;
  lastNameEn: string;
};

export default function SendNoticePage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, can, activeCompany } = useAuthStore();
  const canSend =
    can("communications.write") ||
    can("employee_relations.write") ||
    can("training.write");
  const { data: employees } = useCompanyApi<Employee[]>(
    canSend ? "/employees?status=ACTIVE" : null,
  );

  const [busy, setBusy] = useState<"ALERTS" | "EMAIL" | "BOTH" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    body: "",
    scope: "COMPANY",
    employeeId: "",
    linkUrl: "",
  });
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfName, setPdfName] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  async function send(mode: "ALERTS" | "EMAIL" | "BOTH") {
    if (!accessToken || !activeCompany) return;
    if (!form.title.trim() || !form.body.trim()) {
      setError(ar ? "العنوان والنص مطلوبان" : "Title and body are required");
      return;
    }
    if (form.scope === "EMPLOYEE" && !form.employeeId) {
      setError(ar ? "اختر موظفاً" : "Select an employee");
      return;
    }
    setBusy(mode);
    setError(null);
    setMsg(null);
    const channels =
      mode === "ALERTS"
        ? (["IN_APP"] as const)
        : mode === "EMAIL"
          ? (["EMAIL"] as const)
          : (["IN_APP", "EMAIL"] as const);
    const attachmentUrls = [pdfUrl, imageUrl].filter(Boolean);
    try {
      const res = await apiPost<{
        notified: number;
        emailConfigured?: boolean;
        company?: { nameEn: string; code: string } | null;
        emailedWithoutUser?: number;
      }>(
        "/notifications/send",
        accessToken,
        {
          title: form.title,
          body: form.body,
          scope: form.scope,
          employeeId: form.employeeId || undefined,
          linkUrl: form.linkUrl || undefined,
          href: form.linkUrl || "/employee/notices",
          attachmentUrls,
          channels: [...channels],
        },
        activeCompany.id,
      );
      const companyLabel =
        res.company?.nameEn ?? activeCompany.nameEn ?? activeCompany.code;
      setMsg(
        ar
          ? `تم الإرسال إلى ${res.notified} مستلم · الشركة: ${companyLabel}`
          : `Sent to ${res.notified} recipient(s) · Company: ${companyLabel}${
              mode === "EMAIL" || mode === "BOTH"
                ? res.emailConfigured === false
                  ? " (email skipped — SMTP not configured)"
                  : " · mail queued"
                : " · in-app alerts"
            }`,
      );
      setForm({ ...form, title: "", body: "", linkUrl: "" });
      setPdfUrl("");
      setPdfName("");
      setImageUrl("");
      setTimeout(() => router.push("/communications"), 900);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  if (!canSend) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={ar ? "إرسال إشعار" : "Send notice"}
          description="communications.write required"
        />
        <Link href="/communications" className="dash-chip">
          Back
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "إرسال إشعار / بريد" : "Send notice / mail"}
        description={
          ar
            ? "صفحة منفصلة عن الصندوق — رابط، PDF، صور، تنبيهات أو بريد."
            : "Separate from the inbox — link, PDF, images, alerts or email."
        }
        actions={
          <Link href="/communications" className="dash-chip">
            {ar ? "صندوق الوارد" : "Back to inbox"}
          </Link>
        }
      />

      {activeCompany ? (
        <div className="rounded-xl border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-4 py-3 text-[13px] text-[var(--semantic-info-fg)]">
          <span className="opacity-70">{ar ? "الإرسال باسم الشركة" : "Sending as company"}: </span>
          <strong>{activeCompany.nameEn ?? activeCompany.code}</strong>
          {activeCompany.code ? (
            <span className="ms-2 text-[11px] opacity-60">
              ({activeCompany.code})
            </span>
          ) : null}
        </div>
      ) : null}

      {msg ? (
        <div className="rounded-lg border border-[var(--semantic-success)] bg-[var(--semantic-success-bg)] px-3 py-2 text-[12px]">
          {msg}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="hr-card mx-auto max-w-2xl space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            className={fieldClass}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={ar ? "العنوان" : "Title"}
          />
          <select
            className={fieldClass}
            value={form.scope}
            onChange={(e) => setForm({ ...form, scope: e.target.value })}
          >
            <option value="COMPANY">
              {ar ? "كل موظفي الشركة" : "All company employees"}
            </option>
            <option value="EMPLOYEE">
              {ar ? "موظف محدد" : "Particular employee"}
            </option>
          </select>
        </div>

        {form.scope === "EMPLOYEE" ? (
          <select
            className={fieldClass}
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
          >
            <option value="">{ar ? "الموظف" : "Employee"}</option>
            {(employees ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeNumber} · {e.firstNameEn} {e.lastNameEn}
              </option>
            ))}
          </select>
        ) : null}

        <label className="block text-sm">
          <span className="mb-1 block opacity-70">
            {ar ? "رابط للإرسال (اختياري)" : "Link to send (optional)"}
          </span>
          <input
            className={fieldClass}
            value={form.linkUrl}
            onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
            placeholder="https://… or /employee/notices"
          />
        </label>

        <textarea
          className={`${fieldClass} min-h-[120px] py-2`}
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          placeholder={ar ? "نص الإشعار" : "Notice body"}
        />

        <DocumentUploadField
          label={ar ? "رفع PDF من جهازك" : "Upload PDF from your device"}
          value={pdfUrl}
          fileName={pdfName}
          accept="application/pdf,.pdf"
          onChange={(url, meta) => {
            setPdfUrl(url);
            setPdfName(meta?.originalName ?? "");
          }}
          hint={ar ? "PDF · حتى 8MB" : "PDF · max 8MB"}
        />

        <ImageUploadField
          purpose="OTHER"
          ownerType="COMPANY"
          ownerId={activeCompany?.id}
          label={ar ? "رفع صورة" : "Upload image"}
          value={imageUrl}
          onChange={(url) => setImageUrl(url)}
        />

        <div className="flex flex-wrap gap-2 border-t border-[#071D27]/08 pt-4">
          <button
            type="button"
            className="dash-chip"
            disabled={Boolean(busy)}
            onClick={() => void send("ALERTS")}
          >
            {busy === "ALERTS"
              ? "…"
              : ar
                ? "إرسال تنبيهات فقط"
                : "Send alerts only"}
          </button>
          <button
            type="button"
            className="rounded-lg bg-[#1a73e8] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
            disabled={Boolean(busy)}
            onClick={() => void send("EMAIL")}
          >
            {busy === "EMAIL"
              ? "…"
              : ar
                ? "إرسال بريد فقط"
                : "Send mail only"}
          </button>
          <button
            type="button"
            className="rounded-lg bg-[#e91e8c] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
            disabled={Boolean(busy)}
            onClick={() => void send("BOTH")}
          >
            {busy === "BOTH"
              ? "…"
              : ar
                ? "تنبيهات + بريد"
                : "Alerts + mail"}
          </button>
          <Link href="/communications" className="dash-chip">
            {ar ? "إلغاء" : "Cancel"}
          </Link>
        </div>
      </div>
    </div>
  );
}
