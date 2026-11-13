"use client";

type Props = {
  open: boolean;
  title: string;
  subtitle?: string;
  language?: string;
  updatedAt?: string;
  contentText?: string | null;
  hasPdf?: boolean;
  onOpenPdf?: () => void;
  onClose: () => void;
  onEdit?: () => void;
  canEdit?: boolean;
};

export function DocumentReader({
  open,
  title,
  subtitle,
  language,
  updatedAt,
  contentText,
  hasPdf,
  onOpenPdf,
  onClose,
  onEdit,
  canEdit = true,
}: Props) {
  if (!open) return null;

  const body = contentText?.trim() || "";

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#f7f6f4]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#071D27]/10 bg-white px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Document reader
          </p>
          <h2 className="truncate text-[18px] font-semibold text-[#071D27]">{title}</h2>
          <p className="mt-0.5 text-[12px] text-[var(--text-taupe)]">
            {[subtitle, language, updatedAt ? `Updated ${updatedAt}` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasPdf && onOpenPdf ? (
            <button type="button" className="dash-chip" onClick={onOpenPdf}>
              Open PDF
            </button>
          ) : null}
          {canEdit && onEdit ? (
            <button
              type="button"
              className="dash-primary-btn h-9 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
              onClick={onEdit}
            >
              Edit
            </button>
          ) : null}
          <button type="button" className="dash-chip" onClick={onClose}>
            Close
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-4 py-8 sm:px-6">
        <article className="hr-card p-6 sm:p-8">
          <h1 className="mb-6 text-[22px] font-semibold leading-snug text-[#071D27]">{title}</h1>
          {body ? (
            <div className="whitespace-pre-wrap text-[15px] leading-8 text-[#071D27]/88">
              {body}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#071D27]/15 bg-[#f2f2f2] px-4 py-10 text-center text-[13px] text-[var(--text-taupe)]">
              {hasPdf
                ? "No text body stored. Use Open PDF to read the attached file."
                : "No content stored for this document yet."}
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
