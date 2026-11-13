"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type Dash = {
  totals: {
    requisitions: number;
    openVacancies: number;
    pendingApprovals: number;
    activeCandidates: number;
    interviewsScheduled: number;
    pendingOffers: number;
    acceptedOffers: number;
    hired: number;
  };
  stages: Array<{ stage: string; count: number }>;
};

type Job = {
  id: string;
  titleEn: string;
  status: string;
  openingsCount: number;
  filledCount?: number;
  location?: string | null;
  _count?: { applications: number };
};

type Pipeline = {
  columns: Array<{
    stage: string;
    items: Array<{
      id: string;
      status: string;
      candidate: { id: string; fullNameEn: string; email?: string | null };
      job: { id: string; titleEn: string };
    }>;
  }>;
};

const STAGE_FLOW = [
  "APPLIED",
  "SCREENED",
  "SHORTLISTED",
  "INTERVIEW",
  "ASSESSMENT",
  "FINAL_INTERVIEW",
  "OFFER",
  "HIRED",
];

export default function RecruitmentPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const { data: dash, reload: reloadDash } = useCompanyApi<Dash>("/recruitment/dashboard");
  const { data: jobs, reload: reloadJobs } = useCompanyApi<Job[]>("/recruitment/jobs");
  const { data: pipeline, reload: reloadPipe } = useCompanyApi<Pipeline>("/recruitment/pipeline");
  const { data: analytics } = useCompanyApi<{
    avgTimeToHireDays: number | null;
    conversion: { applied: number; hired: number; offerAcceptanceRate: number | null };
  }>("/recruitment/analytics");
  const [busy, setBusy] = useState(false);
  const [jobFilter, setJobFilter] = useState("");

  const cards = useMemo(
    () => [
      { label: locale === "ar" ? "الطلبات" : "Requisitions", value: dash?.totals.requisitions ?? 0 },
      { label: locale === "ar" ? "شواغر مفتوحة" : "Open vacancies", value: dash?.totals.openVacancies ?? 0 },
      { label: locale === "ar" ? "بانتظار الموافقة" : "Pending approvals", value: dash?.totals.pendingApprovals ?? 0 },
      { label: locale === "ar" ? "مرشحون" : "Candidates", value: dash?.totals.activeCandidates ?? 0 },
      { label: locale === "ar" ? "مقابلات" : "Interviews", value: dash?.totals.interviewsScheduled ?? 0 },
      { label: locale === "ar" ? "عروض صادرة" : "Issued offers", value: dash?.totals.pendingOffers ?? 0 },
      { label: locale === "ar" ? "عروض مقبولة" : "Accepted offers", value: dash?.totals.acceptedOffers ?? 0 },
      { label: locale === "ar" ? "تعيينات" : "Hired", value: dash?.totals.hired ?? 0 },
    ],
    [dash, locale],
  );

  async function moveStage(applicationId: string, toStatus: string) {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost(
        `/recruitment/applications/${applicationId}/transition`,
        accessToken,
        { toStatus },
        activeCompany.id,
      );
      reloadPipe();
      reloadDash();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function transitionJob(id: string, action: string) {
    if (!accessToken || !activeCompany) return;
    setBusy(true);
    try {
      await apiPost(
        `/recruitment/jobs/${id}/transition`,
        accessToken,
        { action },
        activeCompany.id,
      );
      reloadJobs();
      reloadDash();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const filteredJobs = (jobs ?? []).filter(
    (j) => !jobFilter || j.status === jobFilter,
  );

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "التوظيف" : "Recruitment"}
        description={
          locale === "ar"
            ? "طلبات التوظيف، مسار المرشحين، المقابلات، العروض، والتعيين."
            : "Requisitions, ATS pipeline, interviews, offers, and hire conversion."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/recruitment/candidates" className="dash-chip">
              {locale === "ar" ? "المرشحون" : "Candidates"}
            </Link>
            <Link href="/recruitment/interviews" className="dash-chip">
              {locale === "ar" ? "المقابلات" : "Interviews"}
            </Link>
            <Link href="/recruitment/offers" className="dash-chip">
              {locale === "ar" ? "العروض" : "Offers"}
            </Link>
            <Link href="/recruitment/probation" className="dash-chip">
              {locale === "ar" ? "التجربة" : "Probation"}
            </Link>
            <Link href="/onboarding" className="dash-chip">
              {locale === "ar" ? "التهيئة" : "Onboarding"}
            </Link>
            <Link
              href="/recruitment/campaigns/new"
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
            >
              {locale === "ar" ? "طلب توظيف" : "New requisition"}
            </Link>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="hr-card p-4">
            <p className="label-caps">{c.label}</p>
            <p className="mt-2 text-[22px] font-semibold text-[#071D27]">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="hr-card p-4">
          <p className="label-caps">{locale === "ar" ? "متوسط وقت التعيين" : "Avg time to hire"}</p>
          <p className="mt-2 text-[20px] font-semibold">
            {analytics?.avgTimeToHireDays != null
              ? `${analytics.avgTimeToHireDays}d`
              : "—"}
          </p>
        </div>
        <div className="hr-card p-4">
          <p className="label-caps">{locale === "ar" ? "معدل قبول العرض" : "Offer accept rate"}</p>
          <p className="mt-2 text-[20px] font-semibold">
            {analytics?.conversion.offerAcceptanceRate != null
              ? `${analytics.conversion.offerAcceptanceRate}%`
              : "—"}
          </p>
        </div>
        <div className="hr-card p-4">
          <p className="label-caps">{locale === "ar" ? "التحويل" : "Applied → Hired"}</p>
          <p className="mt-2 text-[20px] font-semibold">
            {analytics?.conversion.hired ?? 0}/{analytics?.conversion.applied ?? 0}
          </p>
        </div>
      </div>

      <div className="hr-card mb-6 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-[#071D27]">
            {locale === "ar" ? "مسار التوظيف (ATS)" : "ATS pipeline"}
          </p>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {(pipeline?.columns ?? [])
            .filter((c) => STAGE_FLOW.includes(c.stage) || c.stage === "HOLD" || c.stage === "REJECTED")
            .map((col) => (
              <div
                key={col.stage}
                className="min-w-[200px] flex-1 rounded-[1rem] border border-[#071D27]/08 bg-[#f7f8f8] p-3"
              >
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-taupe)]">
                  {col.stage} · {col.items.length}
                </p>
                <div className="space-y-2">
                  {col.items.slice(0, 8).map((item) => {
                    const idx = STAGE_FLOW.indexOf(item.status);
                    const next = idx >= 0 && idx < STAGE_FLOW.length - 1 ? STAGE_FLOW[idx + 1] : null;
                    return (
                      <div key={item.id} className="rounded-[0.8rem] bg-white p-2 shadow-sm">
                        <Link
                          href={`/recruitment/candidates/${item.candidate.id}`}
                          className="text-[12px] font-semibold underline-offset-2 hover:underline"
                        >
                          {item.candidate.fullNameEn}
                        </Link>
                        <p className="text-[11px] text-[var(--text-taupe)]">{item.job.titleEn}</p>
                        {next && item.status !== "HIRED" ? (
                          <button
                            type="button"
                            disabled={busy}
                            className="mt-1 text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                            onClick={() => moveStage(item.id, next)}
                          >
                            → {next}
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold">
          {locale === "ar" ? "طلبات / وظائف" : "Requisitions / jobs"}
        </p>
        <select
          className={fieldClass}
          value={jobFilter}
          onChange={(e) => setJobFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {["DRAFT", "PENDING_APPROVAL", "APPROVED", "OPEN", "CLOSED", "FILLED", "CANCELLED"].map(
            (s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ),
          )}
        </select>
      </div>

      <EntityDataTable
        rows={filteredJobs}
        rowKey={(r) => r.id}
        emptyTitle="No requisitions"
        columns={[
          {
            key: "title",
            header: locale === "ar" ? "المسمى" : "Title",
            render: (r) => (
              <Link href={`/recruitment/campaigns/${r.id}`} className="underline-offset-2 hover:underline">
                {r.titleEn}
              </Link>
            ),
          },
          {
            key: "status",
            header: locale === "ar" ? "الحالة" : "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "head",
            header: locale === "ar" ? "الشواغر" : "Headcount",
            render: (r) => `${r.filledCount ?? 0}/${r.openingsCount}`,
          },
          {
            key: "apps",
            header: locale === "ar" ? "المتقدمون" : "Applicants",
            render: (r) => r._count?.applications ?? 0,
          },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <div className="flex flex-wrap gap-1">
                {r.status === "DRAFT" ? (
                  <button type="button" className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]" disabled={busy} onClick={() => transitionJob(r.id, "submit")}>
                    Submit
                  </button>
                ) : null}
                {r.status === "PENDING_APPROVAL" ? (
                  <>
                    <button type="button" className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]" disabled={busy} onClick={() => transitionJob(r.id, "approve")}>
                      Approve
                    </button>
                    <button type="button" className="text-[10px] font-semibold uppercase text-[var(--semantic-danger-fg)]" disabled={busy} onClick={() => transitionJob(r.id, "reject")}>
                      Reject
                    </button>
                  </>
                ) : null}
                {r.status === "APPROVED" || r.status === "CLOSED" ? (
                  <button type="button" className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]" disabled={busy} onClick={() => transitionJob(r.id, "publish")}>
                    Publish
                  </button>
                ) : null}
                {r.status === "OPEN" ? (
                  <button type="button" className="text-[10px] font-semibold uppercase" disabled={busy} onClick={() => transitionJob(r.id, "close")}>
                    Close
                  </button>
                ) : null}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
