"use client";

import { useT } from "@/i18n/useT";

type Props = {
  onView?: () => void;
  onEdit?: () => void;
  viewLabel?: string;
  editLabel?: string;
  className?: string;
};

/** Standard list row actions: ghost outline pills (never default blue). */
export function RowActions({
  onView,
  onEdit,
  viewLabel,
  editLabel,
  className,
}: Props) {
  const t = useT();
  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${className ?? ""}`}
      data-no-row-click
      onClick={(e) => e.stopPropagation()}
    >
      {onView ? (
        <button
          type="button"
          className="btn-ghost"
          onClick={(e) => {
            e.stopPropagation();
            onView();
          }}
        >
          {viewLabel ?? t("common.view")}
        </button>
      ) : null}
      {onEdit ? (
        <button
          type="button"
          className="btn-ghost"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
        >
          {editLabel ?? t("common.edit")}
        </button>
      ) : null}
    </div>
  );
}
