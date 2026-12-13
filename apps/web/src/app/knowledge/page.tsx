"use client";

import { useRef, useState } from "react";
import { FileText, Paperclip, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { fieldClass, selectClass } from "@/components/ui/AdvancedFilterPanel";
import { EntityModal } from "@/components/ui/EntityModal";
import { RowActions } from "@/components/ui/RowActions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DocumentReader, formatBytes } from "@/components/knowledge/DocumentReader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import {
  apiDelete,
  apiDownloadAuthenticatedFile,
  apiGet,
  apiOpenAuthenticatedFile,
  apiPatch,
  apiPost,
  apiUpload,
} from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";
import { useToastStore } from "@/stores/toast-store";
import { tr } from "@/i18n/tr";

type Attachment = {
  id: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
};

type Doc = {
  id: string;
  folder: string;
  title: string;
  language: string;
  contentText?: string | null;
  fileUrl?: string | null;
  updatedAt: string;
  attachments?: Attachment[];
};

const ATTACHMENT_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "odt",
  "ods",
  "rtf",
  "txt",
  "csv",
  "png",
  "jpg",
  "jpeg",
  "webp",
];
const ACCEPT = ATTACHMENT_EXTENSIONS.map((e) => `.${e}`).join(",");
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_FILES_PER_DOC = 20;

const emptyForm = {
  folder: "HR Policies",
  title: "",
  contentText: "",
  language: "EN",
  pdfBase64: undefined as string | undefined,
  pdfFileName: undefined as string | undefined,
};

function readPdfAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read PDF"));
    reader.readAsDataURL(file);
  });
}

function extOf(name: string) {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

export default function KnowledgePage() {
  const locale = useLocaleStore((s) => s.locale);
  const ar = locale === "ar";
  const { accessToken, can } = useAuthStore();
  const toastSuccess = useToastStore((s) => s.success);
  const toastError = useToastStore((s) => s.error);
  const canWrite = can("knowledge.write");
  const { data, loading, error, reload, companyId } = useCompanyApi<Doc[]>("/knowledge");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Doc[] | null>(null);
  const [viewing, setViewing] = useState<Doc | null>(null);
  const [editing, setEditing] = useState<Doc | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [existingAttachments, setExistingAttachments] = useState<Attachment[]>([]);
  const [existingFileUrl, setExistingFileUrl] = useState<string | null>(null);
  const [existingFileDocId, setExistingFileDocId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const filesInput = useRef<HTMLInputElement>(null);

  const folders = Array.from(new Set((data ?? []).map((d) => d.folder))).sort();

  async function openKnowledgePdf(docId: string) {
    if (!accessToken || !companyId) return;
    try {
      await apiOpenAuthenticatedFile(`/knowledge/${docId}/file`, accessToken, companyId);
    } catch (err) {
      toastError(
        tr("Unable to open PDF", "تعذّر فتح ملف PDF"),
        err instanceof Error ? err.message : undefined,
      );
    }
  }

  async function openAttachment(docId: string, a: Attachment) {
    if (!accessToken || !companyId) return;
    try {
      await apiOpenAuthenticatedFile(
        `/knowledge/${docId}/attachments/${a.id}/file`,
        accessToken,
        companyId,
      );
    } catch (err) {
      toastError(
        tr("Unable to open file", "تعذّر فتح الملف"),
        err instanceof Error ? err.message : undefined,
      );
    }
  }

  async function downloadAttachment(docId: string, a: Attachment) {
    if (!accessToken || !companyId) return;
    try {
      await apiDownloadAuthenticatedFile(
        `/knowledge/${docId}/attachments/${a.id}/file?download=1`,
        accessToken,
        a.fileName,
        companyId,
      );
    } catch (err) {
      toastError(
        tr("Unable to download file", "تعذّر تنزيل الملف"),
        err instanceof Error ? err.message : undefined,
      );
    }
  }

  async function search() {
    if (!accessToken || !companyId || !q.trim()) return;
    try {
      const rows = await apiGet<Doc[]>(
        `/knowledge/search?q=${encodeURIComponent(q.trim())}`,
        accessToken,
        companyId,
      );
      setHits(rows);
    } catch (err) {
      toastError(
        tr("Search failed", "فشل البحث"),
        err instanceof Error ? err.message : undefined,
      );
    }
  }

  function resetEditorState() {
    setNewFiles([]);
    setUploadPct(null);
    if (filesInput.current) filesInput.current.value = "";
  }

  function openCreate() {
    setForm(emptyForm);
    setExistingFileUrl(null);
    setExistingFileDocId(null);
    setExistingAttachments([]);
    resetEditorState();
    setEditing(null);
    setCreating(true);
  }

  function openEdit(row: Doc) {
    setViewing(null);
    setForm({
      folder: row.folder,
      title: row.title,
      contentText: row.contentText ?? "",
      language: row.language,
      pdfBase64: undefined,
      pdfFileName: undefined,
    });
    setExistingFileUrl(row.fileUrl ?? null);
    setExistingFileDocId(row.fileUrl ? row.id : null);
    setExistingAttachments(row.attachments ?? []);
    resetEditorState();
    setEditing(row);
    setCreating(false);
  }

  function closeEditor() {
    setCreating(false);
    setEditing(null);
    resetEditorState();
  }

  async function onPdfPick(file: File | null) {
    if (!file) return;
    if (file.type !== "application/pdf") {
      toastError(tr("Please attach a PDF file", "يرجى إرفاق ملف PDF"));
      return;
    }
    const pdfBase64 = await readPdfAsBase64(file);
    setForm((f) => ({ ...f, pdfBase64, pdfFileName: file.name }));
  }

  function onFilesPick(list: FileList | null) {
    if (!list || list.length === 0) return;
    const incoming = Array.from(list);
    const accepted: File[] = [];
    for (const f of incoming) {
      if (!ATTACHMENT_EXTENSIONS.includes(extOf(f.name))) {
        toastError(
          tr("File type not allowed", "نوع الملف غير مسموح"),
          f.name,
        );
        continue;
      }
      if (f.size > MAX_FILE_BYTES) {
        toastError(
          tr("File is larger than 15 MB", "حجم الملف أكبر من 15 ميغابايت"),
          f.name,
        );
        continue;
      }
      accepted.push(f);
    }
    setNewFiles((prev) => {
      const merged = [...prev];
      for (const f of accepted) {
        if (!merged.some((m) => m.name === f.name && m.size === f.size)) merged.push(f);
      }
      const room = MAX_FILES_PER_DOC - existingAttachments.length;
      if (merged.length > room) {
        toastError(
          tr(
            `A policy can have at most ${MAX_FILES_PER_DOC} attachments`,
            `الحد الأقصى للمرفقات في السياسة الواحدة هو ${MAX_FILES_PER_DOC}`,
          ),
        );
        return merged.slice(0, Math.max(room, 0));
      }
      return merged;
    });
    if (filesInput.current) filesInput.current.value = "";
  }

  async function removeExistingAttachment(a: Attachment) {
    if (!accessToken || !companyId || !editing) return;
    if (
      !confirm(
        ar
          ? `إزالة المرفق «${a.fileName}»؟`
          : `Remove attachment “${a.fileName}”?`,
      )
    ) {
      return;
    }
    try {
      await apiDelete(`/knowledge/${editing.id}/attachments/${a.id}`, accessToken, companyId);
      setExistingAttachments((list) => list.filter((x) => x.id !== a.id));
      toastSuccess(tr("Attachment removed", "تمت إزالة المرفق"), a.fileName);
      reload();
    } catch (err) {
      toastError(
        tr("Delete failed", "فشل الحذف"),
        err instanceof Error ? err.message : undefined,
      );
    }
  }

  async function save() {
    if (!accessToken || !companyId) return;
    if (!form.title.trim() || !form.folder.trim()) {
      toastError(
        tr("Folder and title are required", "المجلد والعنوان مطلوبان"),
      );
      return;
    }
    setBusy(true);
    try {
      const payload = {
        folder: form.folder,
        title: form.title,
        contentText: form.contentText,
        language: form.language,
        ...(form.pdfBase64
          ? { pdfBase64: form.pdfBase64, pdfFileName: form.pdfFileName }
          : {}),
      };
      let docId: string;
      if (editing) {
        await apiPatch(`/knowledge/${editing.id}`, accessToken, payload, companyId);
        docId = editing.id;
      } else {
        const created = await apiPost<{ id: string }>("/knowledge", accessToken, payload, companyId);
        docId = created.id;
      }

      let uploadFailed: string | null = null;
      if (newFiles.length) {
        try {
          const fd = new FormData();
          for (const f of newFiles) fd.append("files", f, f.name);
          await apiUpload(`/knowledge/${docId}/attachments`, accessToken, fd, companyId, (pct) =>
            setUploadPct(pct),
          );
        } catch (err) {
          uploadFailed = err instanceof Error ? err.message : "Upload failed";
        }
      }

      if (uploadFailed) {
        toastError(
          tr(
            "Policy saved, but the attachments could not be uploaded",
            "تم حفظ السياسة لكن تعذّر رفع المرفقات",
          ),
          uploadFailed,
        );
      } else {
        toastSuccess(
          editing
            ? tr("Policy updated", "تم تحديث السياسة")
            : tr("Policy created", "تمت إضافة السياسة"),
          newFiles.length
            ? ar
              ? `${newFiles.length} مرفق`
              : `${newFiles.length} file(s) attached`
            : undefined,
        );
      }
      closeEditor();
      reload();
      if (hits) setHits(null);
    } catch (err) {
      toastError(
        tr("Save failed", "فشل الحفظ"),
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
      setUploadPct(null);
    }
  }

  async function remove() {
    if (!accessToken || !companyId || !editing) return;
    setBusy(true);
    try {
      await apiDelete(`/knowledge/${editing.id}`, accessToken, companyId);
      setConfirmDelete(false);
      closeEditor();
      reload();
      toastSuccess(tr("Document deleted", "تم حذف المستند"));
    } catch (err) {
      toastError(
        tr("Delete failed", "فشل الحذف"),
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  async function indexDoc(row: Doc) {
    if (!accessToken || !companyId) return;
    setBusy(true);
    try {
      const res = await apiPost<{ chunkCount: number }>(
        `/knowledge/${row.id}/index`,
        accessToken,
        {},
        companyId,
      );
      toastSuccess(
        res.chunkCount
          ? ar
            ? `تمت فهرسة ${res.chunkCount} جزء لـ «${row.title}»`
            : `Indexed ${res.chunkCount} chunk${res.chunkCount === 1 ? "" : "s"} for “${row.title}”.`
          : ar
            ? `لا يوجد محتوى للفهرسة في «${row.title}»`
            : `No content to index for “${row.title}”.`,
      );
    } catch (err) {
      toastError(
        tr("Index failed", "فشلت الفهرسة"),
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  const actionCol = {
    key: "actions",
    header: tr("Actions", "الإجراءات"),
    render: (r: Doc) => (
      <div
        className="flex flex-wrap items-center gap-1.5"
        data-no-row-click
        onClick={(e) => e.stopPropagation()}
      >
        <RowActions
          onView={() => setViewing(r)}
          onEdit={canWrite ? () => openEdit(r) : undefined}
        />
        {canWrite ? (
          <button
            type="button"
            className="dash-chip !px-2.5 !py-1 text-[11px]"
            disabled={busy || !r.contentText?.trim()}
            onClick={(e) => {
              e.stopPropagation();
              void indexDoc(r);
            }}
          >
            {tr("Index", "فهرسة")}
          </button>
        ) : null}
      </div>
    ),
  };

  const filesCol = {
    key: "files",
    header: tr("Files", "الملفات"),
    render: (r: Doc) => {
      const n = (r.attachments?.length ?? 0) + (r.fileUrl ? 1 : 0);
      return n ? (
        <span className="inline-flex items-center gap-1 text-[12px]">
          <Paperclip size={12} />
          {n}
        </span>
      ) : (
        "—"
      );
    },
  };

  return (
    <div>
      <PageHeader
        title={tr("Knowledge & Policies", "المعرفة والسياسات")}
        description={tr(
          "Unified library for company policies, regulations, procedures, and handbooks. Add text and attach documents (PDF, Word, Excel, PowerPoint, images).",
          "مكتبة موحّدة للسياسات واللوائح والإجراءات وأدلة الشركة. أضف نصاً وأرفق المستندات (PDF وWord وExcel وPowerPoint وصور).",
        )}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
            >
              {tr("Add document", "إضافة مستند")}
            </button>
          ) : null
        }
      />
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <form
        className="hr-card mb-4 flex gap-2 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <input
          className={fieldClass}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (!e.target.value.trim()) setHits(null);
          }}
          placeholder={tr("Search policies...", "ابحث في السياسات...")}
        />
        <button type="submit" className="dash-chip">
          {tr("Search", "بحث")}
        </button>
      </form>
      {hits ? (
        <div className="mb-4">
          <p className="mb-2 text-[12px] text-[var(--text-taupe)]">
            {ar ? `${hits.length} نتيجة بحث` : `${hits.length} search results`}
          </p>
          <EntityDataTable
            rows={hits}
            rowKey={(r) => r.id}
            emptyTitle={tr("No matches", "لا توجد نتائج مطابقة")}
            onRowClick={(r) => setViewing(r)}
            columns={[
              { key: "folder", header: tr("Folder", "المجلد"), render: (r) => r.folder },
              { key: "title", header: tr("Title", "العنوان"), render: (r) => r.title },
              filesCol,
              actionCol,
            ]}
          />
        </div>
      ) : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle={tr("No knowledge documents", "لا توجد مستندات معرفية")}
        onRowClick={(r) => setViewing(r)}
        columns={[
          { key: "folder", header: tr("Folder", "المجلد"), render: (r) => r.folder },
          { key: "title", header: tr("Title", "العنوان"), render: (r) => r.title },
          {
            key: "lang",
            header: tr("Lang", "اللغة"),
            render: (r) => (r.language === "AR" ? tr("Arabic", "العربية") : tr("English", "الإنجليزية")),
          },
          filesCol,
          {
            key: "updated",
            header: tr("Updated", "آخر تحديث"),
            render: (r) =>
              new Date(r.updatedAt).toLocaleDateString(ar ? "ar-SA" : "en-GB"),
          },
          actionCol,
        ]}
      />

      <DocumentReader
        open={Boolean(viewing)}
        title={viewing?.title ?? ""}
        subtitle={viewing?.folder}
        language={viewing?.language === "AR" ? tr("Arabic", "العربية") : tr("English", "الإنجليزية")}
        updatedAt={
          viewing
            ? new Date(viewing.updatedAt).toLocaleString(ar ? "ar-SA" : "en-GB")
            : undefined
        }
        contentText={viewing?.contentText}
        hasPdf={Boolean(viewing?.fileUrl)}
        onOpenPdf={() => viewing && openKnowledgePdf(viewing.id)}
        attachments={viewing?.attachments ?? []}
        onOpenAttachment={(a) => viewing && openAttachment(viewing.id, a)}
        onDownloadAttachment={(a) => viewing && downloadAttachment(viewing.id, a)}
        onClose={() => setViewing(null)}
        canEdit={canWrite}
        onEdit={() => viewing && openEdit(viewing)}
      />

      <EntityModal
        open={creating || Boolean(editing)}
        mode={editing ? "edit" : "create"}
        title={editing ? editing.title : tr("New knowledge document", "مستند معرفي جديد")}
        onClose={closeEditor}
        onSave={save}
        onDelete={editing ? () => setConfirmDelete(true) : undefined}
        busy={busy}
        maxWidthClass="max-w-xl"
      >
        <input
          className={fieldClass}
          placeholder={tr("Folder", "المجلد")}
          list="knowledge-folders"
          value={form.folder}
          onChange={(e) => setForm({ ...form, folder: e.target.value })}
        />
        <datalist id="knowledge-folders">
          {folders.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <input
          className={fieldClass}
          placeholder={tr("Title", "العنوان")}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <select
          className={selectClass}
          value={form.language}
          onChange={(e) => setForm({ ...form, language: e.target.value })}
        >
          <option value="EN">{tr("English", "الإنجليزية")}</option>
          <option value="AR">{tr("Arabic", "العربية")}</option>
        </select>
        <textarea
          className={`${fieldClass} h-28 py-2`}
          placeholder={tr("Content", "المحتوى")}
          dir="auto"
          value={form.contentText}
          onChange={(e) => setForm({ ...form, contentText: e.target.value })}
        />

        <div className="rounded-xl border border-[#071D27]/10 bg-[#faf9f6] p-3">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            {tr("Attach documents & files", "إرفاق مستندات وملفات")}
          </p>
          <p className="mb-2 text-[11.5px] text-[var(--text-taupe)]">
            {tr(
              "PDF, Word, Excel, PowerPoint, CSV/TXT or images — up to 15 MB each. You can attach several files.",
              "PDF وWord وExcel وPowerPoint وCSV/TXT أو صور — حتى 15 ميغابايت للملف. يمكنك إرفاق عدة ملفات.",
            )}
          </p>

          {existingAttachments.length > 0 ? (
            <ul className="mb-2 space-y-1.5">
              {existingAttachments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[12px]"
                >
                  <button
                    type="button"
                    className="flex min-w-0 items-center gap-1.5 text-start underline-offset-2 hover:underline"
                    onClick={() => editing && downloadAttachment(editing.id, a)}
                    title={tr("Download", "تنزيل")}
                  >
                    <FileText size={13} className="shrink-0" />
                    <span className="truncate" dir="auto">
                      {a.fileName}
                    </span>
                    <span className="shrink-0 text-[var(--text-muted)]">({formatBytes(a.byteSize)})</span>
                  </button>
                  <button
                    type="button"
                    className="shrink-0 text-[var(--semantic-danger-fg)]"
                    aria-label={tr("Remove", "إزالة")}
                    onClick={() => void removeExistingAttachment(a)}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {newFiles.length > 0 ? (
            <ul className="mb-2 space-y-1.5">
              {newFiles.map((f) => (
                <li
                  key={`${f.name}-${f.size}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#071D27]/20 bg-white px-2.5 py-1.5 text-[12px]"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Paperclip size={13} className="shrink-0" />
                    <span className="truncate" dir="auto">
                      {f.name}
                    </span>
                    <span className="shrink-0 text-[var(--text-muted)]">({formatBytes(f.size)})</span>
                  </span>
                  <button
                    type="button"
                    className="shrink-0"
                    aria-label={tr("Remove", "إزالة")}
                    onClick={() =>
                      setNewFiles((list) => list.filter((x) => x !== f))
                    }
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <input
            ref={filesInput}
            type="file"
            multiple
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => onFilesPick(e.target.files)}
          />
          <button
            type="button"
            className="dash-chip inline-flex items-center gap-1.5"
            disabled={busy}
            onClick={() => filesInput.current?.click()}
          >
            <Paperclip size={13} />
            {tr("Choose files", "اختيار الملفات")}
          </button>
          {uploadPct != null ? (
            <p className="mt-1.5 text-[12px] text-[var(--text-taupe)]">
              {tr("Uploading…", "جارٍ الرفع…")} {uploadPct}%
            </p>
          ) : null}
        </div>

        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            {tr("Main PDF (optional)", "ملف PDF الرئيسي (اختياري)")}
          </p>
          <input
            type="file"
            accept="application/pdf"
            className="text-[12px]"
            onChange={(e) => onPdfPick(e.target.files?.[0] ?? null)}
          />
          {form.pdfBase64 ? (
            <p className="mt-1 text-[12px] text-[var(--charcoal)]">
              {tr("Ready to upload:", "جاهز للرفع:")} {form.pdfFileName}
            </p>
          ) : existingFileUrl && existingFileDocId ? (
            <button
              type="button"
              className="mt-1 inline-block text-[12px] text-[var(--charcoal)] underline"
              onClick={() => openKnowledgePdf(existingFileDocId)}
            >
              {tr("Current PDF attached", "ملف PDF الحالي مرفق")}
            </button>
          ) : (
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">
              {tr("No PDF attached", "لا يوجد ملف PDF مرفق")}
            </p>
          )}
        </div>
      </EntityModal>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title={tr("Delete document?", "حذف المستند؟")}
        message={tr(
          "This knowledge document and all of its attachments will be permanently removed.",
          "سيتم حذف هذا المستند وجميع مرفقاته نهائياً.",
        )}
        confirmLabel={tr("Delete", "حذف")}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </div>
  );
}
