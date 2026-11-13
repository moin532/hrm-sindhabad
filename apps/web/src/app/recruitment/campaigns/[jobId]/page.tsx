"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ExternalLink, FileText, Link2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { apiGet } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type CampaignDetail = {
  id: string;
  campaignCode?: string | null;
  campaignName?: string | null;
  titleEn: string;
  titleAr?: string | null;
  department?: string | null;
  location?: string | null;
  employmentType?: string | null;
  openingsCount: number;
  description: string;
  requirements?: string | null;
  responsibilities?: string | null;
  benefits?: string | null;
  offerSalaryMin?: string | number | null;
  offerSalaryMax?: string | number | null;
  offerCurrency: string;
  offerHousing?: string | number | null;
  offerTransport?: string | number | null;
  offerNotes?: string | null;
  targetHireDate?: string | null;
  publishAt?: string | null;
  closeAt?: string | null;
  hiringManager?: string | null;
  status: string;
  campaignLinks: Array<{
    id: string;
    label: string;
    channel?: string | null;
    url: string;
    utmSource?: string | null;
    utmMedium?: string | null;
    utmCampaign?: string | null;
    isPrimary: boolean;
    notes?: string | null;
  }>;
  attachments: Array<{
    id: string;
    title: string;
    category: string;
    fileUrl?: string | null;
    notes?: string | null;
  }>;
  applications: Array<{
    id: string;
    status: string;
    candidate: {
      id: string;
      fullNameEn: string;
      email?: string | null;
      phone?: string | null;
    };
  }>;
  _count?: { applications: number };
};

function money(value: string | number | null | undefined, currency: string) {
  if (value == null || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(n)) return String(value);
  return `${n.toLocaleString()} ${currency}`;
}

function fmtDate(value?: string | null) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export default function CampaignDetailPage() {
  const params = useParams();
  const jobId = String(params.jobId ?? "");
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const [job, setJob] = useState<CampaignDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken || !activeCompany || !jobId) return;
    setLoading(true);
    apiGet<CampaignDetail>(`/recruitment/jobs/${jobId}`, accessToken, activeCompany.id)
      .then((data) => {
        setJob(data);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  }, [accessToken, activeCompany?.id, jobId]);

  if (loading) {
    return <div className="p-6 text-[13px] text-[#071D27]/60">Loading campaign…</div>;
  }

  if (error || !job) {
    return (
      <div>
        <PageHeader title="Campaign" description={error ?? "Not found"} />
        <Link href="/recruitment" className="dash-chip">
          Back to recruitment
        </Link>
      </div>
    );
  }

  const title = locale === "ar" ? job.titleAr ?? job.titleEn : job.titleEn;

  return (
    <div className="page-stack">
      <PageHeader
        title={job.campaignName || title}
        description={
          [job.campaignCode, job.department, job.location, job.employmentType]
            .filter(Boolean)
            .join(" · ") || "Recruitment campaign"
        }
        actions={
          <div className="flex gap-2">
            <StatusBadge status={job.status} />
            <Link href="/recruitment" className="dash-chip">
              Back
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="hr-card space-y-3 p-5 lg:col-span-2">
          <h3 className="text-[14px] font-semibold">Role</h3>
          <p className="text-[15px] font-medium">{title}</p>
          <p className="whitespace-pre-wrap text-[13px] text-[#071D27]/80">{job.description}</p>
          {job.responsibilities ? (
            <div>
              <p className="label-caps mb-1">Responsibilities</p>
              <p className="whitespace-pre-wrap text-[13px]">{job.responsibilities}</p>
            </div>
          ) : null}
          {job.requirements ? (
            <div>
              <p className="label-caps mb-1">Requirements</p>
              <p className="whitespace-pre-wrap text-[13px]">{job.requirements}</p>
            </div>
          ) : null}
          {job.benefits ? (
            <div>
              <p className="label-caps mb-1">Benefits</p>
              <p className="whitespace-pre-wrap text-[13px]">{job.benefits}</p>
            </div>
          ) : null}
        </section>

        <section className="hr-card space-y-3 p-5">
          <h3 className="text-[14px] font-semibold">Offer package</h3>
          <dl className="space-y-2 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-taupe)]">Salary</dt>
              <dd>
                {money(job.offerSalaryMin, job.offerCurrency)}
                {job.offerSalaryMax != null ? ` – ${money(job.offerSalaryMax, job.offerCurrency)}` : ""}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-taupe)]">Housing</dt>
              <dd>{money(job.offerHousing, job.offerCurrency)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-taupe)]">Transport</dt>
              <dd>{money(job.offerTransport, job.offerCurrency)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-taupe)]">Openings</dt>
              <dd>{job.openingsCount}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-taupe)]">Hiring manager</dt>
              <dd>{job.hiringManager || "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-taupe)]">Target hire</dt>
              <dd>{fmtDate(job.targetHireDate)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-taupe)]">Publish</dt>
              <dd>{fmtDate(job.publishAt)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-taupe)]">Close</dt>
              <dd>{fmtDate(job.closeAt)}</dd>
            </div>
          </dl>
          {job.offerNotes ? (
            <p className="border-t border-[#071D27]/08 pt-3 text-[12px] text-[var(--text-taupe)]">
              {job.offerNotes}
            </p>
          ) : null}
        </section>
      </div>

      <section className="hr-card space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4" />
          <h3 className="text-[14px] font-semibold">Campaign links</h3>
        </div>
        {job.campaignLinks.length === 0 ? (
          <p className="text-[13px] text-[var(--text-taupe)]">No posting links yet.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {job.campaignLinks.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-[#071D27]/08 p-3 transition hover:border-[#071D27]/18"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold">
                      {link.label}
                      {link.isPrimary ? (
                        <span className="ms-2 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          Primary
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-taupe)]">
                      {[link.channel, link.utmSource, link.utmMedium, link.utmCampaign]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                    {link.notes ? (
                      <p className="mt-1 text-[12px] text-[var(--text-taupe)]">{link.notes}</p>
                    ) : null}
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                </div>
                <p className="mt-2 truncate text-[11px] text-[var(--semantic-success)]">{link.url}</p>
              </a>
            ))}
          </div>
        )}
      </section>

      <section className="hr-card space-y-3 p-5">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4" />
          <h3 className="text-[14px] font-semibold">Documents</h3>
        </div>
        {job.attachments.length === 0 ? (
          <p className="text-[13px] text-[var(--text-taupe)]">No attachments.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {job.attachments.map((att) => (
              <div key={att.id} className="rounded-xl border border-[#071D27]/08 p-3">
                <p className="text-[13px] font-semibold">{att.title}</p>
                <p className="mt-0.5 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  {att.category}
                </p>
                {att.notes ? (
                  <p className="mt-1 text-[12px] text-[var(--text-taupe)]">{att.notes}</p>
                ) : null}
                {att.fileUrl ? (
                  <a
                    href={att.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-[12px] text-[var(--semantic-success)]"
                  >
                    Open file <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <EntityDataTable
          title={`Applications (${job._count?.applications ?? job.applications.length})`}
          rows={job.applications}
          rowKey={(r) => r.id}
          emptyTitle="No applications yet"
          columns={[
            { key: "name", header: "Candidate", render: (r) => r.candidate.fullNameEn },
            { key: "email", header: "Email", render: (r) => r.candidate.email ?? "—" },
            { key: "phone", header: "Phone", render: (r) => r.candidate.phone ?? "—" },
            {
              key: "status",
              header: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
          ]}
        />
      </section>
    </div>
  );
}
