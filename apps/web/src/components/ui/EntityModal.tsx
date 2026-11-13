"use client";

import { useEffect, useId, useRef } from "react";
import { useT } from "@/i18n/useT";

type Props = {
  open: boolean;
  title: string;
  mode?: "create" | "edit";
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => void;
  busy?: boolean;
  saveLabel?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
};

/** Create / edit shell. Delete appears only in edit mode when onDelete is provided. */
export function EntityModal({
  open,
  title,
  mode = "create",
  onClose,
  onSave,
  onDelete,
  busy,
  saveLabel,
  children,
  maxWidthClass = "max-w-lg",
}: Props) {
  const t = useT();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    const focusables = () =>
      panel
        ? Array.from(
            panel.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          )
        : [];
    const list = focusables();
    (list.find((el) => el.tagName === "INPUT" || el.tagName === "TEXTAREA") ??
      list[0] ??
      panel)?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused.current?.focus?.();
    };
  }, [open, onClose, busy]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#071D27]/35 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      role="presentation"
    >
      <div
        ref={panelRef}
        className={`hr-card w-full ${maxWidthClass} space-y-3 p-5 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[92vh] max-sm:max-w-none max-sm:overflow-y-auto max-sm:rounded-b-none max-sm:rounded-t-[1.25rem]`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {mode === "edit" ? t("common.edit") : t("common.create")}
            </p>
            <h3 id={titleId} className="mt-0.5 text-[15px] font-semibold text-[var(--charcoal)]">
              {title}
            </h3>
          </div>
          {mode === "edit" && onDelete ? (
            <button
              type="button"
              disabled={busy}
              onClick={onDelete}
              className="min-h-11 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--semantic-danger-fg)] hover:bg-red-100 disabled:opacity-50"
            >
              {t("common.delete")}
            </button>
          ) : null}
        </div>

        <div className="space-y-3">{children}</div>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            className="dash-chip min-h-11"
            disabled={busy}
            onClick={onClose}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            disabled={busy}
            className="dash-primary-btn min-h-11 rounded-[var(--radius-button)] px-4 text-[11px] font-semibold uppercase tracking-[0.16em] disabled:opacity-50"
            onClick={onSave}
          >
            {saveLabel ?? (mode === "edit" ? t("common.saveChanges") : t("common.create"))}
          </button>
        </div>
      </div>
    </div>
  );
}
