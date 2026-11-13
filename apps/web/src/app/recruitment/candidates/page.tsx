"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Candidate = {
  id: string;
  fullNameEn: string;
  email?: string | null;
  phone?: string | null;
  source?: string | null;
  currentTitle?: string | null;
  skills: string[];
  applications: Array<{ id: string; status: string; job: { titleEn: string } }>;
};

export default function CandidatesPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const [search, setSearch] = useState("");
  const { data, reload, loading, error } = useCompanyApi<Candidate[]>(
    `/recruitment/candidates${search ? `?search=${encodeURIComponent(search)}` : ""}`,
    [search],
  );
  const { data: jobs } = useCompanyApi<Array<{ id: string; titleEn: string; status: string }>>(
    "/recruitment/jobs?status=OPEN",
  );
  const [form, setForm] = useState({
    fullNameEn: "",
    email: "",
    phone: "",
    source: "",
    skills: "",
    resumeText: "",
  });
  const [applyJobId, setApplyJobId] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!accessToken || !activeCompany || !form.fullNameEn) return;
    setBusy(true);
    try {
      let parsed: Record<string, unknown> | undefined;
      if (form.resumeText.trim()) {
        const preview = await apiPost<{ extracted: Record<string, unknown> }>(
          "/recruitment/candidates/parse-resume",
          accessToken,
          { resumeText: form.resumeText },
          activeCompany.id,
        );
        parsed = preview.extracted;
      }
      const created = await apiPost<{ id: string }>(
        "/recruitment/candidates",
        accessToken,
        {
          fullNameEn: form.fullNameEn || parsed?.fullNameEn,
          email: form.email || parsed?.email,
          phone: form.phone || parsed?.phone,
          source: form.source || undefined,
          skills: form.skills
            ? form.skills.split(",").map((s) => s.trim()).filter(Boolean)
            : parsed?.skills || [],
          resumeText: form.resumeText || undefined,
          parsedResume: parsed,
        },
        activeCompany.id,
      );
      if (applyJobId) {
        await apiPost(
          "/recruitment/applications",
          accessToken,
          { jobId: applyJobId, candidateId: created.id },
          activeCompany.id,
        );
      }
      setForm({ fullNameEn: "", email: "", phone: "", source: "", skills: "", resumeText: "" });
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "المرشحون" : "Candidates"}
        description={
          locale === "ar"
            ? "قاعدة المرشحين، المستندات، والتقديم على الوظائف."
            : "Candidate directory, resume parse preview, and job applications."
        }
        actions={
          <Link href="/recruitment" className="dash-chip">
            {locale === "ar" ? "لوحة التوظيف" : "Recruitment hub"}
          </Link>
        }
      />

      {error ? <div className="hr-card mb-4 p-4 text-[var(--semantic-danger-fg)] text-[13px]">{error}</div> : null}

      <div className="hr-card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <input className={fieldClass} placeholder="Full name *" value={form.fullNameEn} onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })} />
        <input className={fieldClass} placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className={fieldClass} placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input className={fieldClass} placeholder="Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
        <input className={fieldClass} placeholder="Skills (comma)" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
        <select className={fieldClass} value={applyJobId} onChange={(e) => setApplyJobId(e.target.value)}>
          <option value="">Apply to job (optional)</option>
          {(jobs ?? []).map((j) => (
            <option key={j.id} value={j.id}>{j.titleEn}</option>
          ))}
        </select>
        <textarea
          className={`${fieldClass} sm:col-span-2 lg:col-span-3 min-h-[100px]`}
          placeholder="Paste resume text (optional parse preview)"
          value={form.resumeText}
          onChange={(e) => setForm({ ...form, resumeText: e.target.value })}
        />
        <button
          type="button"
          disabled={busy || !form.fullNameEn}
          className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={create}
        >
          {locale === "ar" ? "إضافة مرشح" : "Add candidate"}
        </button>
      </div>

      <div className="mb-3">
        <input
          className={fieldClass}
          placeholder={locale === "ar" ? "بحث" : "Search"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No candidates"
        columns={[
          {
            key: "name",
            header: locale === "ar" ? "الاسم" : "Name",
            render: (r) => (
              <Link href={`/recruitment/candidates/${r.id}`} className="underline-offset-2 hover:underline">
                {r.fullNameEn}
              </Link>
            ),
          },
          { key: "email", header: "Email", render: (r) => r.email ?? "—" },
          { key: "source", header: "Source", render: (r) => r.source ?? "—" },
          {
            key: "apps",
            header: locale === "ar" ? "الطلبات" : "Applications",
            render: (r) =>
              r.applications.length
                ? r.applications.map((a) => (
                    <div key={a.id} className="flex items-center gap-1">
                      <span className="text-[12px]">{a.job.titleEn}</span>
                      <StatusBadge status={a.status} />
                    </div>
                  ))
                : "—",
          },
        ]}
      />
    </div>
  );
}
