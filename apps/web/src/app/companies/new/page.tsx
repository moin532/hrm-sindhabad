"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

export default function NewCompanyPage() {
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    nameEn: "",
    nameAr: "",
    crNumber: "",
    email: "",
    phone: "",
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    if (!form.code.trim() || !form.nameEn.trim() || !form.nameAr.trim()) {
      setError("Code, English name, and Arabic name are required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await apiPost<{ id: string }>(
        "/companies",
        accessToken,
        {
          code: form.code.trim(),
          nameEn: form.nameEn.trim(),
          nameAr: form.nameAr.trim(),
          crNumber: form.crNumber.trim() || undefined,
          email: form.email.trim() || undefined,
          phone: form.phone.trim() || undefined,
        },
        activeCompany?.id,
      );
      router.push(`/companies/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create company");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "شركة جديدة" : "Add company"}
        description={
          locale === "ar"
            ? "إنشاء شركة جديدة في المجموعة."
            : "Create a new company in the group."
        }
        actions={
          <button type="button" className="dash-chip" onClick={() => router.push("/companies")}>
            Back
          </button>
        }
      />

      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}

      <form onSubmit={onSubmit} className="hr-card max-w-xl space-y-3 p-5">
        <input
          className={fieldClass}
          placeholder="Code (e.g. MK)"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value })}
          required
        />
        <input
          className={fieldClass}
          placeholder="Name (English)"
          value={form.nameEn}
          onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
          required
        />
        <input
          className={fieldClass}
          placeholder="Name (Arabic)"
          value={form.nameAr}
          onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
          required
          dir="rtl"
        />
        <input
          className={fieldClass}
          placeholder="CR number"
          value={form.crNumber}
          onChange={(e) => setForm({ ...form, crNumber: e.target.value })}
        />
        <input
          className={fieldClass}
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          className={fieldClass}
          placeholder="Phone"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="dash-chip" onClick={() => router.push("/companies")}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
          >
            {busy ? "Creating…" : "Create company"}
          </button>
        </div>
      </form>
    </div>
  );
}
