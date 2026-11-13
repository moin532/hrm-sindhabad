"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type CandidateDetail = {
  id: string;
  fullNameEn: string;
  email?: string | null;
  phone?: string | null;
  source?: string | null;
  resumeText?: string | null;
  skills: string[];
  applications: Array<{
    id: string;
    status: string;
    job: { id: string; titleEn: string };
    stageHistory: Array<{ id: string; fromStatus?: string | null; toStatus: string; reason?: string | null; createdAt: string }>;
    interviews: Array<{ id: string; scheduledAt: string; status: string; interviewType: string }>;
    offers: Array<{ id: string; status: string; basicSalary: string | number; revision: number }>;
  }>;
  notes: Array<{ id: string; body: string; createdAt: string }>;
  documents: Array<{ id: string; title: string; category: string; fileUrl?: string | null }>;
};

export default function CandidateDetailPage() {
  const params = useParams<{ candidateId: string }>();
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const { data, reload, error } = useCompanyApi<CandidateDetail>(
    `/recruitment/candidates/${params.candidateId}`,
    [params.candidateId],
  );
  const [note, setNote] = useState("");
  const [interview, setInterview] = useState({
    applicationId: "",
    scheduledAt: "",
    interviewType: "TECHNICAL",
    meetingUrl: "",
  });
  const [offer, setOffer] = useState({
    applicationId: "",
    basicSalary: "",
    housingAllowance: "",
    transportAllowance: "",
    joiningDate: "",
  });
  const [busy, setBusy] = useState(false);

  async function addNote() {
    if (!accessToken || !activeCompany || !note.trim()) return;
    setBusy(true);
    try {
      await apiPost(
        `/recruitment/candidates/${params.candidateId}/notes`,
        accessToken,
        { body: note },
        activeCompany.id,
      );
      setNote("");
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function schedule() {
    if (!accessToken || !activeCompany || !interview.applicationId || !interview.scheduledAt) return;
    setBusy(true);
    try {
      await apiPost("/recruitment/interviews", accessToken, interview, activeCompany.id);
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function createOffer() {
    if (!accessToken || !activeCompany || !offer.applicationId || !offer.basicSalary) return;
    setBusy(true);
    try {
      await apiPost(
        "/recruitment/offers",
        accessToken,
        {
          applicationId: offer.applicationId,
          basicSalary: Number(offer.basicSalary),
          housingAllowance: offer.housingAllowance ? Number(offer.housingAllowance) : undefined,
          transportAllowance: offer.transportAllowance
            ? Number(offer.transportAllowance)
            : undefined,
          joiningDate: offer.joiningDate || undefined,
        },
        activeCompany.id,
      );
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (!data && !error) {
    return <div className="p-6 text-[13px] text-[var(--text-taupe)]">Loading…</div>;
  }
  if (error || !data) {
    return <div className="hr-card m-4 p-4 text-[var(--semantic-danger-fg)]">{error ?? "Not found"}</div>;
  }

  return (
    <div>
      <PageHeader
        title={data.fullNameEn}
        description={`${data.email ?? "—"} · ${data.phone ?? "—"} · ${data.source ?? "source n/a"}`}
        actions={
          <Link href="/recruitment/candidates" className="dash-chip">
            {locale === "ar" ? "رجوع" : "Back"}
          </Link>
        }
      />

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <div className="hr-card p-4">
          <p className="mb-2 text-[13px] font-semibold">{locale === "ar" ? "الطلبات والمسار" : "Applications & timeline"}</p>
          {(data.applications ?? []).map((a) => (
            <div key={a.id} className="mb-3 rounded-[0.8rem] border border-[#071D27]/08 p-3">
              <div className="flex items-center justify-between gap-2">
                <Link href={`/recruitment/campaigns/${a.job.id}`} className="font-semibold underline-offset-2 hover:underline">
                  {a.job.titleEn}
                </Link>
                <StatusBadge status={a.status} />
              </div>
              <ul className="mt-2 space-y-1 text-[11px] text-[var(--text-taupe)]">
                {a.stageHistory.slice(0, 8).map((h) => (
                  <li key={h.id}>
                    {h.createdAt.slice(0, 16).replace("T", " ")} · {h.fromStatus ?? "—"} → {h.toStatus}
                    {h.reason ? ` (${h.reason})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="hr-card space-y-3 p-4">
          <p className="text-[13px] font-semibold">{locale === "ar" ? "ملاحظة" : "Add note"}</p>
          <textarea className={`${fieldClass} min-h-[80px]`} value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="button" className="dash-primary-btn h-9 rounded-[0.8rem] px-3 text-[11px] font-semibold uppercase" disabled={busy} onClick={addNote}>
            Save note
          </button>
          <EntityDataTable
            rows={data.notes}
            rowKey={(r) => r.id}
            emptyTitle="No notes"
            columns={[
              { key: "body", header: "Note", render: (r) => r.body },
              { key: "at", header: "When", render: (r) => r.createdAt.slice(0, 16).replace("T", " ") },
            ]}
          />
        </div>
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <div className="hr-card space-y-2 p-4">
          <p className="text-[13px] font-semibold">Schedule interview</p>
          <select className={fieldClass} value={interview.applicationId} onChange={(e) => setInterview({ ...interview, applicationId: e.target.value })}>
            <option value="">Application</option>
            {data.applications.map((a) => (
              <option key={a.id} value={a.id}>{a.job.titleEn} ({a.status})</option>
            ))}
          </select>
          <input className={fieldClass} type="datetime-local" value={interview.scheduledAt} onChange={(e) => setInterview({ ...interview, scheduledAt: e.target.value })} />
          <select className={fieldClass} value={interview.interviewType} onChange={(e) => setInterview({ ...interview, interviewType: e.target.value })}>
            <option value="TECHNICAL">TECHNICAL</option>
            <option value="HR">HR</option>
            <option value="MANAGER">MANAGER</option>
            <option value="FINAL">FINAL</option>
          </select>
          <input className={fieldClass} placeholder="Meeting URL" value={interview.meetingUrl} onChange={(e) => setInterview({ ...interview, meetingUrl: e.target.value })} />
          <button type="button" className="dash-primary-btn h-9 rounded-[0.8rem] px-3 text-[11px] font-semibold uppercase" disabled={busy} onClick={schedule}>
            Schedule
          </button>
        </div>

        <div className="hr-card space-y-2 p-4">
          <p className="text-[13px] font-semibold">Create offer</p>
          <select className={fieldClass} value={offer.applicationId} onChange={(e) => setOffer({ ...offer, applicationId: e.target.value })}>
            <option value="">Application</option>
            {data.applications.map((a) => (
              <option key={a.id} value={a.id}>{a.job.titleEn} ({a.status})</option>
            ))}
          </select>
          <input className={fieldClass} placeholder="Basic salary *" value={offer.basicSalary} onChange={(e) => setOffer({ ...offer, basicSalary: e.target.value })} />
          <input className={fieldClass} placeholder="Housing" value={offer.housingAllowance} onChange={(e) => setOffer({ ...offer, housingAllowance: e.target.value })} />
          <input className={fieldClass} placeholder="Transport" value={offer.transportAllowance} onChange={(e) => setOffer({ ...offer, transportAllowance: e.target.value })} />
          <input className={fieldClass} type="date" value={offer.joiningDate} onChange={(e) => setOffer({ ...offer, joiningDate: e.target.value })} />
          <button type="button" className="dash-primary-btn h-9 rounded-[0.8rem] px-3 text-[11px] font-semibold uppercase" disabled={busy} onClick={createOffer}>
            Draft offer
          </button>
          <p className="text-[11px] text-[var(--text-taupe)]">
            Complete offer approval on the Offers page, then hire after acceptance.
          </p>
        </div>
      </div>
    </div>
  );
}
