"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiPost, apiUpload } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { RequestPayloadView } from "@/components/services/RequestPayloadView";

type Detail = {
  id: string;
  requestNumber: string;
  status: string;
  fulfillmentStatus: string;
  priority: string;
  description?: string | null;
  payload: Record<string, unknown>;
  slaDueAt?: string | null;
  employee?: {
    firstNameEn: string;
    lastNameEn: string;
    employeeNumber: string;
  } | null;
  definition?: { nameEn: string; nameAr: string; code: string } | null;
  linkedPolicies?: Array<{ id: string; title: string; folder: string }>;
  events: Array<{ id: string; summary: string; createdAt: string; eventType: string }>;
  comments: Array<{ id: string; body: string; isInternal: boolean; createdAt: string }>;
  fulfillments: Array<{ id: string; kind: string; status: string; createdAt: string }>;
  attachments?: Array<{
    id: string;
    fileName: string;
    mimeType?: string | null;
    sizeBytes?: number | null;
    createdAt: string;
  }>;
};

export default function ServiceRequestDetailPage() {
  const params = useParams<{ requestId: string }>();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { data, loading, error, reload, accessToken, companyId } =
    useCompanyApi<Detail>(`/services/requests/${params.requestId}`);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(toStatus: string, extra?: Record<string, unknown>) {
    if (!accessToken || !companyId || !data) return;
    setBusy(true);
    try {
      await apiPost(
        `/services/requests/${data.id}/transition`,
        accessToken,
        { toStatus, note: note || undefined, ...extra },
        companyId,
      );
      setNote("");
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function addComment(isInternal: boolean) {
    if (!accessToken || !companyId || !data || !note.trim()) return;
    setBusy(true);
    try {
      await apiPost(
        `/services/requests/${data.id}/comments`,
        accessToken,
        { body: note, isInternal },
        companyId,
      );
      setNote("");
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Comment failed");
    } finally {
      setBusy(false);
    }
  }

  async function uploadAttachment(file: File | null) {
    if (!accessToken || !companyId || !data || !file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await apiUpload(`/services/requests/${data.id}/attachments`, accessToken, fd, companyId);
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="p-4 text-sm opacity-70">{ar ? "جاري التحميل…" : "Loading…"}</p>;
  if (error || !data)
    return <p className="p-4 text-sm text-[var(--semantic-danger-fg)]">{error ?? "Not found"}</p>;

  return (
    <div className="space-y-6">
      <PageHeader
        title={data.requestNumber}
        description={
          ar
            ? data.definition?.nameAr ?? data.definition?.nameEn
            : data.definition?.nameEn
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={data.status} />
            <span className="dash-chip">{data.fulfillmentStatus}</span>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="hr-card space-y-2 p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold">{ar ? "التفاصيل" : "Details"}</h2>
          <p className="text-sm">
            <span className="opacity-60">{ar ? "الموظف: " : "Employee: "}</span>
            {data.employee
              ? `${data.employee.firstNameEn} ${data.employee.lastNameEn} (${data.employee.employeeNumber})`
              : "—"}
          </p>
          <p className="text-sm">
            <span className="opacity-60">{ar ? "الأولوية: " : "Priority: "}</span>
            {data.priority}
          </p>
          {data.slaDueAt && (
            <p className="text-sm">
              <span className="opacity-60">SLA: </span>
              {new Date(data.slaDueAt).toLocaleString(ar ? "ar-SA" : "en-SA")}
            </p>
          )}
          {data.description && (
            <p className="text-sm whitespace-pre-wrap">{data.description}</p>
          )}
          {(data.linkedPolicies?.length ?? 0) > 0 ? (
            <div className="rounded-xl border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-3 py-2 text-[12px] text-[var(--semantic-info-fg)]">
              <p className="font-semibold">
                {ar ? "السياسات المطبقة على هذا الطلب" : "HR policies applied to this request"}
              </p>
              <ul className="mt-1 list-disc ps-4">
                {data.linkedPolicies!.map((p) => (
                  <li key={p.id}>
                    <Link href="/knowledge" className="underline underline-offset-2">
                      {p.folder} · {p.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="mt-3">
            <RequestPayloadView
              schemaFields={
                (data.definition as { formSchema?: { fields?: Array<{ key: string; labelEn?: string; labelAr?: string }> } } | null | undefined)
                  ?.formSchema?.fields
              }
              payload={data.payload}
              attachments={data.attachments}
              requestId={data.id}
              accessToken={accessToken}
              companyId={companyId}
              ar={ar}
            />
          </div>
          {!["COMPLETED", "CANCELED", "WITHDRAWN", "REJECTED"].includes(data.status) && (
            <label className="dash-chip mt-3 inline-flex cursor-pointer items-center gap-2">
              {busy ? (ar ? "جاري الرفع…" : "Uploading…") : ar ? "رفع ملف" : "Upload file"}
              <input
                type="file"
                className="hidden"
                disabled={busy}
                onChange={(e) => {
                  void uploadAttachment(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </section>

        <section className="hr-card space-y-3 p-5">
          <h2 className="text-sm font-semibold">{ar ? "إجراءات HR" : "HR actions"}</h2>
          <textarea
            className="ios-field min-h-[80px] w-full"
            placeholder={ar ? "ملاحظة / توضيح" : "Note / clarification"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className="dash-chip" onClick={() => act("APPROVED")}>
              {ar ? "اعتماد" : "Approve"}
            </button>
            <button type="button" disabled={busy} className="dash-chip" onClick={() => act("REJECTED")}>
              {ar ? "رفض" : "Reject"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="dash-chip"
              onClick={() => act("CLARIFICATION_REQUIRED")}
            >
              {ar ? "طلب توضيح" : "Request clarification"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="dash-chip"
              onClick={() =>
                act("ASSIGNED_FOR_FULFILLMENT", {
                  assigneeId: undefined,
                  fulfillmentStatus: "IN_PROGRESS",
                })
              }
            >
              {ar ? "بدء التنفيذ" : "Start fulfillment"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="dash-chip"
              onClick={() =>
                act("FULFILLED", {
                  fulfillmentStatus: "DONE",
                  fulfillment: { kind: "MANUAL_RECORD", payload: { note } },
                })
              }
            >
              {ar ? "تسجيل التنفيذ" : "Record fulfillment"}
            </button>
            <button type="button" disabled={busy} className="dash-chip" onClick={() => act("COMPLETED")}>
              {ar ? "إغلاق" : "Close case"}
            </button>
            <button type="button" disabled={busy} className="dash-chip" onClick={() => addComment(true)}>
              {ar ? "ملاحظة داخلية" : "Internal note"}
            </button>
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="hr-card p-5">
          <h2 className="mb-3 text-sm font-semibold">{ar ? "الخط الزمني" : "Timeline"}</h2>
          <ul className="space-y-2 text-sm">
            {data.events.map((e) => (
              <li key={e.id} className="border-b border-black/5 pb-2">
                <div className="font-medium">{e.summary}</div>
                <div className="text-xs opacity-60">
                  {e.eventType} · {new Date(e.createdAt).toLocaleString(ar ? "ar-SA" : "en-SA")}
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="hr-card p-5">
          <h2 className="mb-3 text-sm font-semibold">{ar ? "التعليقات" : "Comments"}</h2>
          <ul className="space-y-2 text-sm">
            {data.comments.map((c) => (
              <li key={c.id} className="rounded-lg bg-black/[0.03] p-2">
                {c.isInternal ? <span className="text-xs text-amber-700">Internal · </span> : null}
                {c.body}
              </li>
            ))}
            {data.comments.length === 0 && (
              <li className="opacity-60">{ar ? "لا تعليقات" : "No comments"}</li>
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
