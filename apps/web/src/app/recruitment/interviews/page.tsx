"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type Interview = {
  id: string;
  scheduledAt: string;
  interviewType: string;
  status: string;
  meetingUrl?: string | null;
  location?: string | null;
  candidate: { id: string; fullNameEn: string };
  job: { id: string; titleEn: string };
};

type Pipeline = {
  columns: Array<{
    stage: string;
    items: Array<{
      id: string;
      status: string;
      candidate: { id: string; fullNameEn: string };
      job: { id: string; titleEn: string };
    }>;
  }>;
};

export default function InterviewsPage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite = can("recruitment.write");
  const { data, reload, loading, error } = useCompanyApi<Interview[]>(
    "/recruitment/interviews",
  );
  const { data: pipeline } = useCompanyApi<Pipeline>("/recruitment/pipeline");
  const [evalId, setEvalId] = useState<string | null>(null);
  const [score, setScore] = useState({
    overallScore: "4",
    recommendation: "HIRE",
    feedback: "",
  });
  const [form, setForm] = useState({
    applicationId: "",
    scheduledAt: "",
    interviewType: "TECHNICAL",
    meetingUrl: "",
  });
  const [busy, setBusy] = useState(false);

  const applications = useMemo(() => {
    const rows: Array<{
      id: string;
      label: string;
      status: string;
    }> = [];
    for (const col of pipeline?.columns ?? []) {
      for (const item of col.items ?? []) {
        if (["REJECTED", "WITHDRAWN", "HIRED"].includes(item.status)) continue;
        rows.push({
          id: item.id,
          status: item.status,
          label: `${item.candidate.fullNameEn} · ${item.job.titleEn} (${item.status})`,
        });
      }
    }
    return rows;
  }, [pipeline]);

  async function schedule() {
    if (!accessToken || !activeCompany || !form.applicationId || !form.scheduledAt)
      return;
    setBusy(true);
    try {
      await apiPost(
        "/recruitment/interviews",
        accessToken,
        {
          applicationId: form.applicationId,
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          interviewType: form.interviewType,
          meetingUrl: form.meetingUrl || undefined,
        },
        activeCompany.id,
      );
      setForm({
        applicationId: "",
        scheduledAt: "",
        interviewType: "TECHNICAL",
        meetingUrl: "",
      });
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitEval() {
    if (!accessToken || !activeCompany || !evalId) return;
    setBusy(true);
    try {
      await apiPost(
        `/recruitment/interviews/${evalId}/evaluate`,
        accessToken,
        {
          overallScore: Number(score.overallScore),
          recommendation: score.recommendation,
          feedback: score.feedback,
        },
        activeCompany.id,
      );
      setEvalId(null);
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
        title={locale === "ar" ? "تقويم المقابلات" : "Interview calendar"}
        description={
          locale === "ar"
            ? "جدولة المقابلات وتسجيل التقييمات."
            : "Schedule interviews from the pipeline and record evaluations."
        }
        actions={
          <Link href="/recruitment" className="dash-chip">
            Hub
          </Link>
        }
      />
      {error ? (
        <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div>
      ) : null}

      {canWrite ? (
        <div className="hr-card mb-4 grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <select
            className={fieldClass}
            value={form.applicationId}
            onChange={(e) => setForm({ ...form, applicationId: e.target.value })}
          >
            <option value="">Application</option>
            {applications.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <input
            type="datetime-local"
            className={fieldClass}
            value={form.scheduledAt}
            onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
          />
          <select
            className={fieldClass}
            value={form.interviewType}
            onChange={(e) => setForm({ ...form, interviewType: e.target.value })}
          >
            {["PHONE", "TECHNICAL", "HR", "MANAGER", "FINAL", "VIRTUAL"].map(
              (t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ),
            )}
          </select>
          <input
            className={fieldClass}
            value={form.meetingUrl}
            onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
            placeholder="Meeting URL (optional)"
          />
          <button
            type="button"
            className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] sm:col-span-2 lg:col-span-4 lg:max-w-xs"
            disabled={busy || !form.applicationId || !form.scheduledAt}
            onClick={schedule}
          >
            Schedule interview
          </button>
        </div>
      ) : null}

      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No interviews scheduled"
        emptyDescription="Pick an application above (or open a candidate) and schedule one."
        columns={[
          {
            key: "when",
            header: "When",
            render: (r) => r.scheduledAt.slice(0, 16).replace("T", " "),
          },
          {
            key: "cand",
            header: "Candidate",
            render: (r) => (
              <Link
                href={`/recruitment/candidates/${r.candidate.id}`}
                className="underline-offset-2 hover:underline"
              >
                {r.candidate.fullNameEn}
              </Link>
            ),
          },
          { key: "job", header: "Job", render: (r) => r.job.titleEn },
          { key: "type", header: "Type", render: (r) => r.interviewType },
          {
            key: "status",
            header: "Status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "actions",
            header: "Actions",
            render: (r) =>
              r.status === "SCHEDULED" ? (
                <button
                  type="button"
                  className="text-[10px] font-semibold uppercase text-[var(--semantic-success)]"
                  onClick={() => setEvalId(r.id)}
                >
                  Evaluate
                </button>
              ) : (
                "—"
              ),
          },
        ]}
      />

      {evalId ? (
        <div className="hr-card mt-4 space-y-2 p-4">
          <p className="text-[13px] font-semibold">Interview evaluation</p>
          <input
            className={fieldClass}
            value={score.overallScore}
            onChange={(e) =>
              setScore({ ...score, overallScore: e.target.value })
            }
            placeholder="Overall score"
          />
          <select
            className={fieldClass}
            value={score.recommendation}
            onChange={(e) =>
              setScore({ ...score, recommendation: e.target.value })
            }
          >
            <option value="HIRE">HIRE</option>
            <option value="HOLD">HOLD</option>
            <option value="REJECT">REJECT</option>
          </select>
          <textarea
            className={`${fieldClass} min-h-[80px]`}
            value={score.feedback}
            onChange={(e) => setScore({ ...score, feedback: e.target.value })}
            placeholder="Feedback"
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="dash-primary-btn h-9 rounded-[0.8rem] px-3 text-[11px] font-semibold uppercase"
              disabled={busy}
              onClick={submitEval}
            >
              Submit
            </button>
            <button
              type="button"
              className="dash-chip"
              onClick={() => setEvalId(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
