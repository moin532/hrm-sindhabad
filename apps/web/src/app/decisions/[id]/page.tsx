"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { DocumentUploadField } from "@/components/media/DocumentUploadField";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPatch, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";

type DecisionDetail = {
  id: string;
  decisionType: string;
  titleEn: string;
  status: string;
  reason?: string | null;
  effectiveDate?: string | null;
  details?: Record<string, unknown> | null;
  employeeJustification?: string | null;
  managerJustification?: string | null;
  hrNotes?: string | null;
  amount?: string | number | null;
  currency?: string;
  autoTransitionAt?: string | null;
  submittedAt?: string | null;
  employee: {
    id: string;
    employeeNumber: string;
    firstNameEn: string;
    lastNameEn: string;
    jobTitleEn?: string | null;
    photoUrl?: string | null;
    department?: { nameEn: string } | null;
  };
  steps: Array<{
    id: string;
    stepKey: string;
    labelEn: string;
    status: string;
    actorName?: string | null;
    note?: string | null;
    completedAt?: string | null;
  }>;
  comments: Array<{
    id: string;
    authorName?: string | null;
    body: string;
    createdAt: string;
  }>;
  files: Array<{
    id: string;
    originalName: string;
    url: string;
    createdAt: string;
  }>;
};

export default function DecisionDetailPage() {
  const params = useParams<{ id: string }>();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, activeCompany, can } = useAuthStore();
  const canWrite =
    can("decisions.write") || can("employees.update") || can("employees.write");
  const { data, reload, loading, error } = useCompanyApi<DecisionDetail>(
    `/decisions/${params.id}`,
    [params.id],
  );
  const [panel, setPanel] = useState<"workflow" | "comments" | "files">(
    "workflow",
  );
  const [empJust, setEmpJust] = useState("");
  const [mgrJust, setMgrJust] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function saveJustifications() {
    if (!accessToken || !activeCompany || !data) return;
    setBusy(true);
    try {
      await apiPatch(
        `/decisions/${data.id}`,
        accessToken,
        {
          employeeJustification: empJust || data.employeeJustification,
          managerJustification: mgrJust || data.managerJustification,
        },
        activeCompany.id,
      );
      setMsg("Saved");
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!accessToken || !activeCompany || !data) return;
    setBusy(true);
    try {
      await apiPatch(
        `/decisions/${data.id}`,
        accessToken,
        {
          employeeJustification: empJust || data.employeeJustification,
          managerJustification: mgrJust || data.managerJustification,
        },
        activeCompany.id,
      );
      await apiPost(`/decisions/${data.id}/submit`, accessToken, {}, activeCompany.id);
      setMsg("Submitted");
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function act(action: "APPROVE" | "REJECT" | "ADVANCE") {
    if (!accessToken || !activeCompany || !data) return;
    setBusy(true);
    try {
      await apiPost(
        `/decisions/${data.id}/act`,
        accessToken,
        { action },
        activeCompany.id,
      );
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!accessToken || !activeCompany || !data || !comment.trim()) return;
    setBusy(true);
    try {
      await apiPost(
        `/decisions/${data.id}/comments`,
        accessToken,
        { body: comment },
        activeCompany.id,
      );
      setComment("");
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return <div className="p-6 text-sm opacity-60">Loading decision…</div>;
  }
  if (error || !data) {
    return (
      <div className="hr-card m-4 p-4 text-[var(--semantic-danger-fg)]">{error ?? "Not found"}</div>
    );
  }

  const details = (data.details ?? {}) as Record<string, string>;
  const initials = `${data.employee.firstNameEn?.[0] ?? ""}${data.employee.lastNameEn?.[0] ?? ""}`.toUpperCase();

  return (
    <div className="space-y-4">
      <PageHeader
        title={
          ar
            ? data.titleEn
            : `Details ${data.decisionType.replaceAll("_", " ")}`
        }
        description={`${data.employee.firstNameEn} ${data.employee.lastNameEn} · ${data.employee.employeeNumber}`}
        actions={
          <Link href="/decisions" className="dash-chip">
            {ar ? "كل القرارات" : "All Decisions"}
          </Link>
        }
      />

      {msg ? (
        <div className="rounded-lg border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-3 py-2 text-[12px]">
          {msg}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="hr-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#071D27] text-sm font-semibold text-white">
                  {initials || "EE"}
                </div>
                <div>
                  <p className="text-[15px] font-semibold">
                    {data.employee.firstNameEn} {data.employee.lastNameEn}
                  </p>
                  <p className="text-[12px] text-[#071D27]/60">
                    ID {data.employee.employeeNumber}
                    {data.employee.department?.nameEn
                      ? ` · ${data.employee.department.nameEn}`
                      : ""}
                    {data.employee.jobTitleEn
                      ? ` · ${data.employee.jobTitleEn}`
                      : ""}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={data.status} />
                {canWrite && data.status === "DRAFT" ? (
                  <button
                    type="button"
                    className="dash-primary-btn h-9 rounded-[0.8rem] px-4 text-[11px] font-semibold uppercase"
                    disabled={busy}
                    onClick={submit}
                  >
                    Submit
                  </button>
                ) : null}
                {canWrite && data.status === "WAITING_MANAGER" ? (
                  <button
                    type="button"
                    className="dash-primary-btn h-9 rounded-[0.8rem] px-4 text-[11px] font-semibold uppercase"
                    disabled={busy}
                    onClick={() => act("ADVANCE")}
                  >
                    Manager approve
                  </button>
                ) : null}
                {canWrite && data.status === "WAITING_HR" ? (
                  <>
                    <button
                      type="button"
                      className="dash-primary-btn h-9 rounded-[0.8rem] px-4 text-[11px] font-semibold uppercase"
                      disabled={busy}
                      onClick={() => act("APPROVE")}
                    >
                      HR approve & apply
                    </button>
                    <button
                      type="button"
                      className="dash-chip"
                      disabled={busy}
                      onClick={() => act("REJECT")}
                    >
                      Reject
                    </button>
                  </>
                ) : null}
              </div>
            </div>
            {data.autoTransitionAt ? (
              <p className="mt-2 text-[11px] text-[var(--text-taupe)]">
                Auto Transition:{" "}
                {new Date(data.autoTransitionAt).toLocaleString()}
              </p>
            ) : null}
          </div>

          <div className="hr-card grid gap-3 p-4 sm:grid-cols-2">
            <div>
              <p className="label-caps">Reason</p>
              <p className="mt-1 text-sm">{data.reason ?? details.reasonCode ?? "—"}</p>
            </div>
            <div>
              <p className="label-caps">Date</p>
              <p className="mt-1 text-sm">
                {details.attendanceDate ||
                  (data.effectiveDate
                    ? String(data.effectiveDate).slice(0, 10)
                    : "—")}
              </p>
            </div>
            {data.decisionType === "ABSENT_LATE_DEDUCTION" ? (
              <>
                <div>
                  <p className="label-caps">Late Duration</p>
                  <p className="mt-1 text-sm">{details.lateDuration ?? "—"}</p>
                </div>
                <div>
                  <p className="label-caps">Remaining Hours</p>
                  <p className="mt-1 text-sm">{details.remainingHours ?? "—"}</p>
                </div>
                <div>
                  <p className="label-caps">Early Checkout</p>
                  <p className="mt-1 text-sm">{details.earlyCheckout ?? "—"}</p>
                </div>
                <div>
                  <p className="label-caps">Deduction amount</p>
                  <p className="mt-1 text-sm">
                    {data.amount != null
                      ? `${Number(data.amount).toLocaleString()} ${data.currency}`
                      : "—"}
                  </p>
                </div>
              </>
            ) : null}
            {(data.decisionType === "CHANGE_SALARY" ||
              data.decisionType === "PROMOTION") && (
              <>
                <div>
                  <p className="label-caps">Basic salary</p>
                  <p className="mt-1 text-sm">{String(details.basicSalary ?? "—")}</p>
                </div>
                <div>
                  <p className="label-caps">Housing</p>
                  <p className="mt-1 text-sm">
                    {String(details.housingAllowance ?? "—")}
                  </p>
                </div>
                {details.jobTitleEn ? (
                  <div>
                    <p className="label-caps">New title</p>
                    <p className="mt-1 text-sm">{details.jobTitleEn}</p>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="hr-card space-y-3 p-4">
            <div>
              <p className="label-caps mb-1">Employee Justification</p>
              <textarea
                className={`${fieldClass} min-h-[90px]`}
                defaultValue={data.employeeJustification ?? ""}
                onChange={(e) => setEmpJust(e.target.value)}
                disabled={!canWrite || ["APPLIED", "REJECTED", "CANCELLED"].includes(data.status)}
                placeholder="Employee justification"
              />
            </div>
            <div>
              <p className="label-caps mb-1">Manager Justification</p>
              <textarea
                className={`${fieldClass} min-h-[90px]`}
                defaultValue={data.managerJustification ?? ""}
                onChange={(e) => setMgrJust(e.target.value)}
                disabled={!canWrite || ["APPLIED", "REJECTED", "CANCELLED"].includes(data.status)}
                placeholder="Manager justification"
              />
            </div>
            {canWrite && !["APPLIED", "REJECTED", "CANCELLED"].includes(data.status) ? (
              <button type="button" className="dash-chip" disabled={busy} onClick={saveJustifications}>
                Save justifications
              </button>
            ) : null}
          </div>
        </div>

        <aside className="hr-card flex flex-col p-4">
          <div className="mb-3 flex gap-2 border-b border-[#071D27]/08 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em]">
            {(
              [
                ["workflow", "Request workflow"],
                ["comments", `Comments (${data.comments.length})`],
                ["files", `Files (${data.files.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={panel === k ? "text-[#071D27]" : "text-[var(--text-muted)]"}
                onClick={() => setPanel(k)}
              >
                {label}
              </button>
            ))}
          </div>

          {panel === "workflow" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 text-[10px]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--semantic-info-bg)]" /> Pending
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--semantic-success-bg)]" /> Approved
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Rejected
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-orange-400" /> Cancelled
                </span>
              </div>
              <ol className="space-y-3 border-s-2 border-[#071D27]/1 ps-4">
                {data.steps.map((s) => {
                  const color =
                    s.status === "DONE"
                      ? "bg-[var(--semantic-success-bg)]"
                      : s.status === "ACTIVE"
                        ? "bg-[var(--semantic-info-bg)]"
                        : "bg-[#071D27]/25";
                  return (
                    <li key={s.id} className="relative">
                      <span
                        className={`absolute -start-[1.4rem] top-1 h-3 w-3 rounded-full ${color}`}
                      />
                      <p className="text-[13px] font-semibold">{s.labelEn}</p>
                      <p className="text-[11px] text-[var(--text-taupe)]">
                        {s.actorName ?? "—"}
                        {s.completedAt
                          ? ` · ${String(s.completedAt).slice(0, 16).replace("T", " ")}`
                          : s.status === "ACTIVE"
                            ? " · current"
                            : ""}
                      </p>
                      {s.note ? (
                        <p className="text-[11px] text-[var(--text-muted)]">{s.note}</p>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              <p className="pt-2 text-[11px] text-[var(--text-muted)]">
                Workflow: Penalties / HR Decisions
              </p>
            </div>
          ) : null}

          {panel === "comments" ? (
            <div className="space-y-3">
              {data.comments.length === 0 ? (
                <p className="text-[12px] opacity-60">No comments</p>
              ) : (
                data.comments.map((c) => (
                  <div key={c.id} className="rounded-lg bg-[#f2f2f7] p-2 text-[12px]">
                    <p className="font-semibold">{c.authorName ?? "User"}</p>
                    <p>{c.body}</p>
                    <p className="text-[10px] opacity-50">
                      {String(c.createdAt).slice(0, 16).replace("T", " ")}
                    </p>
                  </div>
                ))
              )}
              {canWrite ? (
                <div className="space-y-2">
                  <textarea
                    className={`${fieldClass} min-h-[70px]`}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add comment"
                  />
                  <button type="button" className="dash-chip" disabled={busy} onClick={postComment}>
                    Post
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {panel === "files" ? (
            <div className="space-y-3">
              {data.files.length === 0 ? (
                <p className="text-[12px] opacity-60">No files</p>
              ) : (
                data.files.map((f) => (
                  <a
                    key={f.id}
                    href={f.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-[12px] underline"
                  >
                    {f.originalName}
                  </a>
                ))
              )}
              {canWrite ? (
                <DocumentUploadField
                  label="Attach file"
                  accept="application/pdf,image/*,.pdf,.png,.jpg"
                  onChange={async (url, meta) => {
                    if (!accessToken || !activeCompany) return;
                    const mediaId = url.includes("/media/")
                      ? url.split("/media/")[1]?.split("/")[0]
                      : undefined;
                    await apiPost(
                      `/decisions/${data.id}/files`,
                      accessToken,
                      {
                        url,
                        mediaId,
                        originalName: meta?.originalName,
                        mimeType: meta?.mimeType,
                      },
                      activeCompany.id,
                    );
                    reload();
                  }}
                />
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
