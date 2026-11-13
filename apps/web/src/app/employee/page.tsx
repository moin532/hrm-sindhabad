"use client";

import { useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPatch } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { navGroups } from "@/config/nav";
import type { SelfServicePayload } from "./_lib/types";

const employeeNav =
  navGroups
    .find((g) => g.titleEn === "Employee")
    ?.items.find((i) => i.href === "/employee")?.children ?? [];

export default function EmployeeHubPage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken } = useAuthStore();
  const { data, loading, error, reload, companyId } =
    useCompanyApi<SelfServicePayload>("/self-service");
  const emp = data?.employee;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    personalEmail: "",
    phone: "",
    whatsapp: "",
    addressLine1: "",
    city: "",
    emergencyName: "",
    emergencyPhone: "",
  });

  function openEdit() {
    const e = emp as SelfServicePayload["employee"] & {
      personalEmail?: string | null;
      whatsapp?: string | null;
      addressLine1?: string | null;
      city?: string | null;
    };
    setForm({
      personalEmail: e?.personalEmail ?? "",
      phone: e?.phone ?? "",
      whatsapp: e?.whatsapp ?? "",
      addressLine1: e?.addressLine1 ?? "",
      city: e?.city ?? "",
      emergencyName: "",
      emergencyPhone: "",
    });
    setEditing(true);
  }

  async function saveProfile() {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      await apiPatch("/self-service/profile", accessToken, form, companyId);
      setEditing(false);
      await reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ar ? "بوابة الموظف" : "Employee portal"}
        description={
          ar
            ? "خدمات الموظف: الحضور، الطلبات، الإجازات، الخطابات، السلف وكشوف الرواتب."
            : "Employee services: attendance, requests, leave, letters, advances, and payslips."
        }
        actions={
          emp ? (
            <button type="button" className="dash-chip" onClick={openEdit}>
              {ar ? "تحديث بياناتي" : "Update my profile"}
            </button>
          ) : null
        }
      />

      {error ? (
        <div className="hr-card p-4 text-sm text-[var(--semantic-danger-fg)]">{error}</div>
      ) : null}
      {loading ? (
        <div className="hr-card p-4 text-sm opacity-70">{ar ? "جاري التحميل…" : "Loading…"}</div>
      ) : null}

      {emp ? (
        <div className="hr-card p-5">
          <p className="label-caps">{ar ? "الملف" : "Profile"}</p>
          <p className="mt-1 text-[18px] font-semibold text-[#071D27]">
            {ar
              ? `${emp.firstNameAr ?? emp.firstNameEn} ${emp.lastNameAr ?? emp.lastNameEn}`
              : `${emp.firstNameEn} ${emp.lastNameEn}`}
          </p>
          <p className="text-[13px] text-[var(--text-taupe)]">
            {emp.employeeNumber}
            {emp.jobTitleEn ? ` · ${emp.jobTitleEn}` : ""}
            {emp.department
              ? ` · ${ar ? emp.department.nameAr ?? emp.department.nameEn : emp.department.nameEn}`
              : ""}
          </p>
        </div>
      ) : null}

      {editing ? (
        <div className="hr-card grid gap-3 p-5 sm:grid-cols-2">
          <input
            className={fieldClass}
            placeholder="Personal email"
            value={form.personalEmail}
            onChange={(e) => setForm({ ...form, personalEmail: e.target.value })}
          />
          <input
            className={fieldClass}
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <input
            className={fieldClass}
            placeholder="WhatsApp"
            value={form.whatsapp}
            onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
          />
          <input
            className={fieldClass}
            placeholder="Address"
            value={form.addressLine1}
            onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
          />
          <input
            className={fieldClass}
            placeholder="City"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
          <input
            className={fieldClass}
            placeholder="Emergency contact name"
            value={form.emergencyName}
            onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
          />
          <input
            className={fieldClass}
            placeholder="Emergency phone"
            value={form.emergencyPhone}
            onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
          />
          <div className="flex gap-2 sm:col-span-2">
            <button type="button" className="dash-chip" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
              disabled={busy}
              onClick={saveProfile}
            >
              Save
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {employeeNav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="hr-card block p-4 transition hover:shadow-[0px_8px_24px_rgba(7,29,39,0.06)]"
          >
            <p className="text-[14px] font-semibold text-[#071D27]">
              {ar ? item.labelAr : item.labelEn}
            </p>
            <p className="mt-2 text-[11px] text-[var(--text-taupe)]">
              {ar ? "فتح الخدمة" : "Open service"} →
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
