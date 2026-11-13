"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EntityDataTable } from "@/components/ui/EntityDataTable";
import { fieldClass } from "@/components/ui/AdvancedFilterPanel";
import { EntityModal } from "@/components/ui/EntityModal";
import { RowActions } from "@/components/ui/RowActions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DocumentReader } from "@/components/knowledge/DocumentReader";
import { useCompanyApi } from "@/hooks/useCompanyApi";
import { apiDelete, apiGet, apiOpenAuthenticatedFile, apiPatch, apiPost } from "@/lib/api";
import { useLocaleStore } from "@/stores/locale-store";
import { useAuthStore } from "@/stores/auth-store";

type Doc = {
  id: string;
  folder: string;
  title: string;
  language: string;
  contentText?: string | null;
  fileUrl?: string | null;
  updatedAt: string;
};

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

export default function KnowledgePage() {
  const locale = useLocaleStore((s) => s.locale);
  const { accessToken, can } = useAuthStore();
  const canWrite = can("knowledge.write");
  const { data, loading, error, reload, companyId } = useCompanyApi<Doc[]>("/knowledge");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Doc[] | null>(null);
  const [viewing, setViewing] = useState<Doc | null>(null);
  const [editing, setEditing] = useState<Doc | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [existingFileUrl, setExistingFileUrl] = useState<string | null>(null);
  const [existingFileDocId, setExistingFileDocId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function openKnowledgePdf(docId: string) {
    if (!accessToken || !companyId) return;
    try {
      await apiOpenAuthenticatedFile(`/knowledge/${docId}/file`, accessToken, companyId);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Unable to open PDF");
    }
  }

  async function search() {
    if (!accessToken || !companyId || !q.trim()) return;
    const rows = await apiGet<Doc[]>(
      `/knowledge/search?q=${encodeURIComponent(q.trim())}`,
      accessToken,
      companyId,
    );
    setHits(rows);
  }

  function openCreate() {
    setForm(emptyForm);
    setExistingFileUrl(null);
    setExistingFileDocId(null);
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
    setEditing(row);
    setCreating(false);
  }

  async function onPdfPick(file: File | null) {
    if (!file) return;
    if (file.type !== "application/pdf") {
      alert("Please attach a PDF file");
      return;
    }
    const pdfBase64 = await readPdfAsBase64(file);
    setForm((f) => ({ ...f, pdfBase64, pdfFileName: file.name }));
  }

  async function save() {
    if (!accessToken || !companyId) return;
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
      if (editing) {
        await apiPatch(`/knowledge/${editing.id}`, accessToken, payload, companyId);
      } else {
        await apiPost("/knowledge", accessToken, payload, companyId);
      }
      setCreating(false);
      setEditing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!accessToken || !companyId || !editing) return;
    setBusy(true);
    try {
      await apiDelete(`/knowledge/${editing.id}`, accessToken, companyId);
      setConfirmDelete(false);
      setEditing(null);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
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
      alert(
        res.chunkCount
          ? `Indexed ${res.chunkCount} chunk${res.chunkCount === 1 ? "" : "s"} for “${row.title}”.`
          : `No content to index for “${row.title}”.`,
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : "Index failed");
    } finally {
      setBusy(false);
    }
  }

  const actionCol = {
    key: "actions",
    header: "Actions",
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
            Index
          </button>
        ) : null}
      </div>
    ),
  };

  return (
    <div>
      <PageHeader
        title={locale === "ar" ? "المعرفة والسياسات" : "Knowledge & Policies"}
        description={
          locale === "ar"
            ? "مكتبة موحّدة للسياسات واللوائح والإجراءات ونماذج الشركة (نص وPDF). تشمل ما كان سابقاً تحت «المعرفة» و«السياسات» في قائمة واحدةحدة."
            : "Unified library for company policies, regulations, procedures, and handbooks (text and PDF). Merges the former Knowledge and Policies menus into one place."
        }
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="dash-primary-btn h-10 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
            >
              Add document
            </button>
          ) : null
        }
      />
      {error ? <div className="hr-card mb-4 p-4 text-[13px] text-[var(--semantic-danger-fg)]">{error}</div> : null}
      <div className="hr-card mb-4 flex gap-2 p-3">
        <input
          className={fieldClass}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search policies..."
        />
        <button type="button" className="dash-chip" onClick={search}>
          Search
        </button>
      </div>
      {hits ? (
        <div className="mb-4">
          <p className="mb-2 text-[12px] text-[var(--text-taupe)]">{hits.length} search results</p>
          <EntityDataTable
            rows={hits}
            rowKey={(r) => r.id}
            emptyTitle="No matches"
            onRowClick={(r) => setViewing(r)}
            columns={[
              { key: "folder", header: "Folder", render: (r) => r.folder },
              { key: "title", header: "Title", render: (r) => r.title },
              actionCol,
            ]}
          />
        </div>
      ) : null}
      <EntityDataTable
        loading={loading}
        rows={data ?? []}
        rowKey={(r) => r.id}
        emptyTitle="No knowledge documents"
        onRowClick={(r) => setViewing(r)}
        columns={[
          { key: "folder", header: "Folder", render: (r) => r.folder },
          { key: "title", header: "Title", render: (r) => r.title },
          { key: "lang", header: "Lang", render: (r) => r.language },
          {
            key: "pdf",
            header: "PDF",
            render: (r) => (r.fileUrl ? "Attached" : "—"),
          },
          {
            key: "updated",
            header: "Updated",
            render: (r) => new Date(r.updatedAt).toLocaleDateString(),
          },
          actionCol,
        ]}
      />

      <DocumentReader
        open={Boolean(viewing)}
        title={viewing?.title ?? ""}
        subtitle={viewing?.folder}
        language={viewing?.language}
        updatedAt={viewing ? new Date(viewing.updatedAt).toLocaleString() : undefined}
        contentText={viewing?.contentText}
        hasPdf={Boolean(viewing?.fileUrl)}
        onOpenPdf={() => viewing && openKnowledgePdf(viewing.id)}
        onClose={() => setViewing(null)}
        canEdit={canWrite}
        onEdit={() => viewing && openEdit(viewing)}
      />

      <EntityModal
        open={creating || Boolean(editing)}
        mode={editing ? "edit" : "create"}
        title={editing ? editing.title : "New knowledge document"}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSave={save}
        onDelete={editing ? () => setConfirmDelete(true) : undefined}
        busy={busy}
      >
        <input
          className={fieldClass}
          placeholder="Folder"
          value={form.folder}
          onChange={(e) => setForm({ ...form, folder: e.target.value })}
        />
        <input
          className={fieldClass}
          placeholder="Title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <textarea
          className={`${fieldClass} h-28 py-2`}
          placeholder="Content"
          value={form.contentText}
          onChange={(e) => setForm({ ...form, contentText: e.target.value })}
        />
        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Optional PDF
          </p>
          <input
            type="file"
            accept="application/pdf"
            className="text-[12px]"
            onChange={(e) => onPdfPick(e.target.files?.[0] ?? null)}
          />
          {form.pdfBase64 ? (
            <p className="mt-1 text-[12px] text-[var(--charcoal)]">
              Ready to upload: {form.pdfFileName}
            </p>
          ) : existingFileUrl && existingFileDocId ? (
            <button
              type="button"
              className="mt-1 inline-block text-[12px] text-[var(--charcoal)] underline"
              onClick={() => openKnowledgePdf(existingFileDocId)}
            >
              Current PDF attached
            </button>
          ) : (
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">No PDF attached</p>
          )}
        </div>
      </EntityModal>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title="Delete document?"
        message="This knowledge document will be permanently removed."
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </div>
  );
}
