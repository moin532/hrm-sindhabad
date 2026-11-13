"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/useT";

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
}: Props) {
  const t = useT();
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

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
              'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
          )
        : [];

    requestAnimationFrame(() => {
      const buttons = focusables();
      (buttons[1] ?? buttons[0] ?? panel)?.focus();
    });

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancelRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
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
  }, [open]);

  if (!open) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-[#071D27]/35 p-4"
      style={{ pointerEvents: "auto" }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={panelRef}
        className="hr-card w-full max-w-md p-5 sm:rounded-[var(--radius-panel)] max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-w-none max-sm:rounded-b-none max-sm:rounded-t-[1.25rem]"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
      >
        <h3 id={titleId} className="text-[15px] font-semibold text-[var(--charcoal)]">
          {title}
        </h3>
        <p id={descId} className="mt-2 text-[13px] text-[var(--text-taupe)]">
          {message}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className="dash-chip min-h-11 min-w-11" onClick={onCancel}>
            {cancelLabel ?? t("common.cancel")}
          </button>
          <button
            type="button"
            className={
              danger
                ? "min-h-11 rounded-[var(--radius-button)] border border-red-200 bg-red-600 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-white hover:bg-red-700"
                : "dash-primary-btn min-h-11 rounded-[var(--radius-button)] px-4 text-[11px] font-semibold uppercase tracking-[0.16em]"
            }
            onClick={onConfirm}
          >
            {confirmLabel ?? t("common.confirm")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
