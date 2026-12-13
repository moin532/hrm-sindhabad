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
  description?: string | null;
  payload: Record<string, unknown>;
  employee?: {
    firstNameEn: string;
    lastNameEn: string;
    employeeNumber: string;
  } | null;
  definition?: { nameEn: string; nameAr: string } | null;
  linkedPolicies?: Array<{ id: string; title: string; folder: string }>;
  events: Array<{ id: string; summary: string; createdAt: string }>;
  comments: Array<{ id: string; body: string; createdAt: string }>;
  attachments?: Array<{
    id: string;
    fileName: string;
    mimeType?: string | null;
    sizeBytes?: number | null;
    createdAt: string;
  }>;
};

export default function MyRequestDetailPage() {
  const params = useParams<{ requestId: string }>();
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { data, loading, error, reload, accessToken, companyId } =
    useCompanyApi<Detail>(`/services/requests/${params.requestId}`);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  async function withdraw() {
    if (!accessToken || !companyId || !data) return;
    if (!confirm(ar ? "سحب الطلب؟" : "Withdraw this request?")) return;
    setBusy(true);
    try {
      await apiPost(
        `/services/requests/${data.id}/withdraw`,
        accessToken,
        {},
        companyId,
      );
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Withdraw failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitDraft() {
    if (!accessToken || !companyId || !data) return;
    setBusy(true);
    try {
      await apiPost(
        `/services/requests/${data.id}/submit`,
        accessToken,
        {},
        companyId,
      );
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  async function sendComment() {
    if (!accessToken || !companyId || !data || !comment.trim()) return;
    setBusy(true);
    try {
      await apiPost(
        `/services/requests/${data.id}/comments`,
        accessToken,
        { body: comment },
        companyId,
      );
      setComment("");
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
            <Link href="/self-service/requests" className="dash-chip">
              {ar ? "رجوع" : "Back"}
            </Link>
          </div>
        }
      />

      <section className="hr-card space-y-3 p-5">
        <p className="text-sm">
          <span className="opacity-70">{ar ? "الموظف: " : "Employee: "}</span>
          {data.employee
            ? `${data.employee.employeeNumber} · ${data.employee.firstNameEn} ${data.employee.lastNameEn}`
            : "—"}
        </p>
        <p className="text-sm opacity-70">
          {ar ? "التنفيذ: " : "Fulfillment: "}
          {data.fulfillmentStatus}
        </p>
        {data.description && (
          <p className="text-sm whitespace-pre-wrap">{data.description}</p>
        )}
        {(data.linkedPolicies?.length ?? 0) > 0 ? (
          <div className="rounded-xl border border-[var(--semantic-info)] bg-[var(--semantic-info-bg)] px-3 py-2 text-[12px] text-[var(--semantic-info-fg)]">
            <p className="font-semibold">
              {ar ? "السياسات المطبقة" : "Applied HR policies"}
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
        {!["COMPLETED", "CANCELED", "WITHDRAWN", "REJECTED"].includes(data.status) && (
          <label className="dash-chip inline-flex cursor-pointer">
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
        <div className="flex flex-wrap gap-2">
          {data.status === "DRAFT" && (
            <button type="button" className="dash-chip" disabled={busy} onClick={submitDraft}>
              {ar ? "إرسال الطلب" : "Submit request"}
            </button>
          )}
          {["SUBMITTED", "AWAITING_APPROVAL", "CLARIFICATION_REQUIRED", "UNDER_VALIDATION"].includes(
            data.status,
          ) && (
            <button type="button" className="dash-chip" disabled={busy} onClick={withdraw}>
              {ar ? "سحب الطلب" : "Withdraw request"}
            </button>
          )}
        </div>
      </section>

      <section className="hr-card space-y-3 p-5">
        <h2 className="text-sm font-semibold">
          {ar ? "الخط الزمني للموافقات" : "Approval timeline"}
        </h2>
        <ul className="space-y-2 text-sm">
          {data.events.map((e) => (
            <li key={e.id}>
              {e.summary}
              <span className="ms-2 text-xs opacity-60">
                {new Date(e.createdAt).toLocaleString(ar ? "ar-SA" : "en-SA")}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="hr-card space-y-3 p-5">
        <h2 className="text-sm font-semibold">{ar ? "إضافة تعليق" : "Add comment"}</h2>
        <textarea
          className="ios-field min-h-[80px] w-full"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        <button type="button" className="dash-chip" disabled={busy} onClick={sendComment}>
          {ar ? "إرسال" : "Reply"}
        </button>
        <ul className="space-y-2 text-sm">
          {data.comments.map((c) => (
            <li key={c.id} className="rounded-lg bg-black/[0.03] p-2">
              {c.body}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
