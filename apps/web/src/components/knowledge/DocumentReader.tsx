"use client";

import { Download, ExternalLink, FileText, Paperclip } from "lucide-react";
import { tr } from "@/i18n/tr";

export type ReaderAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
};

type Props = {
  open: boolean;
  title: string;
  subtitle?: string;
  language?: string;
  updatedAt?: string;
  contentText?: string | null;
  hasPdf?: boolean;
  onOpenPdf?: () => void;
  attachments?: ReaderAttachment[];
  onOpenAttachment?: (attachment: ReaderAttachment) => void;
  onDownloadAttachment?: (attachment: ReaderAttachment) => void;
  onClose: () => void;
  onEdit?: () => void;
  canEdit?: boolean;
};

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentReader({
  open,
  title,
  subtitle,
  language,
  updatedAt,
  contentText,
  hasPdf,
  onOpenPdf,
  attachments = [],
  onOpenAttachment,
  onDownloadAttachment,
  onClose,
  onEdit,
  canEdit = true,
}: Props) {
  if (!open) return null;

  const body = contentText?.trim() || "";
  const hasFiles = Boolean(hasPdf) || attachments.length > 0;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#f7f6f4]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#071D27]/10 bg-white px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {tr("Document reader", "قارئ المستندات")}
          </p>
          <h2 className="truncate text-[18px] font-semibold text-[#071D27]">{title}</h2>
          <p className="mt-0.5 text-[12px] text-[var(--text-taupe)]">
            {[
              subtitle,
              language,
              updatedAt ? `${tr("Updated", "آخر تحديث")} ${updatedAt}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasPdf && onOpenPdf ? (
            <button type="button" className="dash-chip" onClick={onOpenPdf}>
              {tr("Open PDF", "فتح ملف PDF")}
            </button>
          ) : null}
          {canEdit && onEdit ? (
            <button
              type="button"
              className="dash-primary-btn h-9 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              onClick={onEdit}
            >
              {tr("Edit", "تعديل")}
            </button>
          ) : null}
          <button type="button" className="dash-chip" onClick={onClose}>
            {tr("Close", "إغلاق")}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 overflow-y-auto px-4 py-8 sm:px-6">
        <article className="hr-card p-6 sm:p-8">
          <h1 className="mb-6 text-[22px] font-semibold leading-snug text-[#071D27]">{title}</h1>
          {body ? (
            <div className="whitespace-pre-wrap text-[15px] leading-8 text-[#071D27]/88">
              {body}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#071D27]/15 bg-[#f2f2f2] px-4 py-10 text-center text-[13px] text-[var(--text-taupe)]">
              {hasFiles
                ? tr(
                    "No text body stored. Use the attached files below to read this policy.",
                    "لا يوجد نص محفوظ. استخدم الملفات المرفقة أدناه لقراءة هذه السياسة.",
                  )
                : tr(
                    "No content stored for this document yet.",
                    "لا يوجد محتوى محفوظ لهذا المستند بعد.",
                  )}
            </div>
          )}
        </article>

        {attachments.length > 0 ? (
          <section className="hr-card p-5 sm:p-6">
            <h3 className="mb-3 flex items-center gap-2 text-[14px] font-semibold text-[#071D27]">
              <Paperclip size={15} />
              {tr("Attached files", "الملفات المرفقة")} ({attachments.length})
            </h3>
            <ul className="divide-y divide-[#071D27]/8">
              {attachments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText size={16} className="shrink-0 text-[var(--text-taupe)]" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#071D27]" dir="auto">
                        {a.fileName}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">{formatBytes(a.byteSize)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {onOpenAttachment &&
                    (a.mimeType === "application/pdf" || a.mimeType.startsWith("image/")) ? (
                      <button
                        type="button"
                        className="dash-chip inline-flex items-center gap-1 !px-2.5 !py-1 text-[11px]"
                        onClick={() => onOpenAttachment(a)}
                      >
                        <ExternalLink size={11} />
                        {tr("Open", "فتح")}
                      </button>
                    ) : null}
                    {onDownloadAttachment ? (
                      <button
                        type="button"
                        className="dash-chip inline-flex items-center gap-1 !px-2.5 !py-1 text-[11px]"
                        onClick={() => onDownloadAttachment(a)}
                      >
                        <Download size={11} />
                        {tr("Download", "تنزيل")}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </div>
  );
}
