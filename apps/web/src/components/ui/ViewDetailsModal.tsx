"use client";

import { useT } from "@/i18n/useT";

export type DetailField = {
  label: string;
  value: React.ReactNode;
};

type Props = {
  open: boolean;
  title: string;
  subtitle?: string;
  fields: DetailField[];
  onClose: () => void;
  onEdit?: () => void;
  editLabel?: string;
  footerExtra?: React.ReactNode;
};

export function ViewDetailsModal({
  open,
  title,
  subtitle,
  fields,
  onClose,
  onEdit,
  editLabel,
  footerExtra,
}: Props) {
  const t = useT();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#071D27]/35 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="hr-card w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="view-details-title"
      >
        <div className="border-b border-[#071D27]/8 px-5 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {t("common.viewDetails")}
          </p>
          <h3 id="view-details-title" className="mt-1 text-[16px] font-semibold text-[#071D27]">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-1 text-[12px] text-[var(--text-taupe)]">{subtitle}</p>
          ) : null}
        </div>

        <dl className="max-h-[60vh] space-y-3 overflow-y-auto px-5 py-4">
          {fields.map((f) => (
            <div key={f.label} className="grid grid-cols-[minmax(7rem,120px)_1fr] gap-3 text-[13px]">
              <dt className="font-medium text-[var(--text-taupe)]">{f.label}</dt>
              <dd className="text-[#071D27] break-words">{f.value ?? "—"}</dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#071D27]/8 px-5 py-3">
          {footerExtra}
          {onEdit ? (
            <button type="button" className="dash-primary-btn h-9 rounded-[0.9rem] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]" onClick={onEdit}>
              {editLabel ?? t("common.edit")}
            </button>
          ) : null}
          <button type="button" className="dash-chip" onClick={onClose}>
            {t("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
