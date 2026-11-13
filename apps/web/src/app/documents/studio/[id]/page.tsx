"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LetterheadCanvas } from "@/components/studio/LetterheadCanvas";
import { MergeFieldPicker } from "@/components/studio/MergeFieldPicker";
import { EmployeeMergePicker } from "@/components/studio/EmployeeMergePicker";
import { StudioToolbar } from "@/components/studio/StudioToolbar";
import type { DocumentDropEditorHandle } from "@/components/studio/DocumentDropEditor";
import type { MergeValues } from "@/components/studio/mergeFields";
import { apiDelete, apiGet, apiOpenAuthenticatedFile, apiPatch, apiPost } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { useLocaleStore } from "@/stores/locale-store";
import { useToastStore } from "@/stores/toast-store";

type Doc = {
  id: string;
  title: string;
  bodyHtml: string;
  status: string;
  employeeId?: string | null;
  mergeSnapshot?: Record<string, unknown> | null;
  verificationRef?: string | null;
  pdfUrl?: string | null;
  company?: { nameEn: string; nameAr: string };
};

function snapshotToValues(snap?: Record<string, unknown> | null): MergeValues {
  if (!snap) return {};
  const out: MergeValues = {};
  for (const [k, v] of Object.entries(snap)) {
    if (v != null && String(v).length) out[k] = String(v);
  }
  return out;
}

export default function DocumentStudioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, activeCompany } = useAuthStore();
  const toastSuccess = useToastStore((s) => s.success);
  const toastError = useToastStore((s) => s.error);
  const editorRef = useRef<DocumentDropEditorHandle>(null);

  const [doc, setDoc] = useState<Doc | null>(null);
  const [bodyHtml, setBodyHtml] = useState("");
  const [title, setTitle] = useState("");
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [mergeValues, setMergeValues] = useState<MergeValues>({});
  const [letterheadUrl, setLetterheadUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const locked = doc ? ["ISSUED", "ARCHIVED"].includes(doc.status) : false;
  const canDelete = doc ? !["ISSUED", "ARCHIVED"].includes(doc.status) : false;

  useEffect(() => {
    if (!accessToken || !activeCompany || !params.id) return;
    apiGet<Doc>(`/documents/${params.id}`, accessToken, activeCompany.id)
      .then((d) => {
        setDoc(d);
        setBodyHtml(d.bodyHtml);
        setTitle(d.title);
        setEmployeeId(d.employeeId ?? null);
        setMergeValues(snapshotToValues(d.mergeSnapshot));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed"));
  }, [accessToken, activeCompany, params.id]);

  useEffect(() => {
    if (!accessToken || !activeCompany) return;
    const isImageUrl = (url?: string | null) =>
      Boolean(url && !/\.pdf($|\?)/i.test(url));
    apiGet<{
      logoUrl?: string | null;
      brandAssets?: Array<{ kind: string; fileUrl: string }>;
    }>(`/companies/${activeCompany.id}`, accessToken, activeCompany.id)
      .then((company) => {
        const assets = company.brandAssets ?? [];
        const letterhead = assets.find((a) => a.kind === "LETTERHEAD")?.fileUrl;
        const logoAsset = assets.find((a) => a.kind === "LOGO")?.fileUrl;
        const candidates = [
          letterhead,
          logoAsset,
          company.logoUrl,
          activeCompany.logoUrl,
        ];
        setLetterheadUrl(candidates.find(isImageUrl) ?? null);
      })
      .catch(() => {
        setLetterheadUrl(
          isImageUrl(activeCompany.logoUrl) ? activeCompany.logoUrl! : null,
        );
      });
  }, [accessToken, activeCompany]);

  async function save() {
    if (!accessToken || !activeCompany || !doc) return;
    setBusy(true);
    try {
      const updated = await apiPatch<Doc>(
        `/documents/${doc.id}`,
        accessToken,
        {
          bodyHtml,
          title,
          employeeId,
          mergeSnapshot: mergeValues,
        },
        activeCompany.id,
      );
      setDoc(updated);
      toastSuccess(
        locale === "ar" ? "تم حفظ المسودة" : "Draft saved",
        title || updated.title,
      );
    } catch (err) {
      toastError(
        locale === "ar" ? "فشل الحفظ" : "Save failed",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  async function openIssuedPdf(documentId: string) {
    if (!accessToken || !activeCompany) return;
    try {
      await apiOpenAuthenticatedFile(
        `/documents/${documentId}/pdf`,
        accessToken,
        activeCompany.id,
      );
    } catch (err) {
      toastError(
        locale === "ar" ? "تعذر فتح PDF" : "Unable to open PDF",
        err instanceof Error ? err.message : undefined,
      );
    }
  }

  async function transition(status: string) {
    if (!accessToken || !activeCompany || !doc) return;
    setBusy(true);
    try {
      await save();
      const updated = await apiPost<Doc>(
        `/documents/${doc.id}/transition`,
        accessToken,
        { status },
        activeCompany.id,
      );
      setDoc(updated);
      if (updated.bodyHtml) setBodyHtml(updated.bodyHtml);
      if (updated.pdfUrl) {
        await openIssuedPdf(updated.id);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Transition failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!accessToken || !activeCompany || !doc) return;
    setBusy(true);
    try {
      await apiDelete(`/documents/${doc.id}`, accessToken, activeCompany.id);
      setConfirmDelete(false);
      router.push("/documents");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
      setBusy(false);
    }
  }

  async function sendToEmployee() {
    if (!accessToken || !activeCompany || !doc) return;
    if (!employeeId) {
      alert(
        locale === "ar"
          ? "اختر موظفاً أولاً من قائمة تطبيق الموظف"
          : "Select an employee first (Apply employee)",
      );
      return;
    }
    setBusy(true);
    try {
      await apiPatch<Doc>(
        `/documents/${doc.id}`,
        accessToken,
        {
          bodyHtml,
          title,
          employeeId,
          mergeSnapshot: mergeValues,
        },
        activeCompany.id,
      );
      const res = await apiPost<{
        ok: boolean;
        to: string;
        skipped?: boolean;
        message: string;
      }>(`/documents/${doc.id}/send`, accessToken, {}, activeCompany.id);
      toastSuccess(
        locale === "ar" ? "تم إرسال الخطاب" : "Letter sent",
        res.message || `Sent to ${res.to}`,
      );
    } catch (err) {
      toastError(
        locale === "ar" ? "فشل الإرسال" : "Send failed",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return <div className="hr-card p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div>;
  }

  if (!doc) {
    return <div className="hr-card p-6 text-[13px] text-[var(--text-taupe)]">Loading studio…</div>;
  }

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "محرر المستند" : "Document editor"}
        description={
          locale === "ar"
            ? "اسحب الحقول وأسقطها على الخطاب — اختر الموظف لتعبئة الأسماء تلقائياً"
            : "Pick & drop fields onto the letterhead — choose an employee to fill names automatically"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canDelete ? (
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--semantic-danger-fg)] hover:bg-red-100 disabled:opacity-50"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </button>
            ) : null}
            <button type="button" className="dash-chip" onClick={() => router.push("/documents")}>
              Back to library
            </button>
          </div>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <StatusBadge status={doc.status} />
        {doc.verificationRef ? (
          <a
            href={`/documents/verify/${doc.verificationRef}`}
            target="_blank"
            rel="noreferrer"
            className="text-[12px] font-medium text-[var(--charcoal)] underline"
          >
            Verify: /documents/verify/{doc.verificationRef}
          </a>
        ) : null}
        {doc.pdfUrl ? (
          <button
            type="button"
            className="text-[12px] font-medium text-[var(--charcoal)] underline"
            onClick={() => openIssuedPdf(doc.id)}
          >
            Open PDF
          </button>
        ) : null}
      </div>

      <StudioToolbar
        status={doc.status}
        busy={busy}
        canSendEmail={Boolean(employeeId)}
        onSave={save}
        onTransition={transition}
        onSendEmail={() => void sendToEmployee()}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete document?"
        message="This document will be permanently removed and you will return to the library."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <LetterheadCanvas
          ref={editorRef}
          title={title}
          companyName={
            locale === "ar"
              ? activeCompany?.nameAr ?? doc.company?.nameAr ?? "Company"
              : activeCompany?.nameEn ?? doc.company?.nameEn ?? "Company"
          }
          companyNameAr={
            locale === "ar"
              ? undefined
              : activeCompany?.nameAr ?? doc.company?.nameAr
          }
          bodyHtml={bodyHtml}
          mergeValues={mergeValues}
          onChangeBody={setBodyHtml}
          letterheadUrl={letterheadUrl}
          readOnly={locked}
        />
        <div className="hr-card h-fit space-y-4 p-4">
          <div>
            <p className="label-caps mb-1">Title</p>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="ios-field h-11 w-full rounded-[0.9rem] border border-[#071D27]/08 bg-[#f2f2f7] px-3.5 text-[13px] outline-none transition focus:border-[#071D27]/18 focus:bg-white focus:ring-4 focus:ring-[#071D27]/[0.04]"
              disabled={locked}
            />
          </div>

          {!locked && (
            <EmployeeMergePicker
              selectedId={employeeId}
              onSelect={(id, values) => {
                setEmployeeId(id);
                setMergeValues(values);
              }}
            />
          )}

          <MergeFieldPicker
            disabled={locked}
            onInsertField={(key) => editorRef.current?.insertField(key)}
            onInsertBlock={(html) => editorRef.current?.insertHtml(html)}
          />

          <div>
            <p className="label-caps mb-1">How it works</p>
            <ul className="space-y-1 text-[12px] text-[var(--text-taupe)]">
              <li>Drag chips onto the letter where they should appear</li>
              <li>Type an employee name to fill every name / job / salary chip</li>
              <li>Tokens stay editable until you issue the PDF</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
