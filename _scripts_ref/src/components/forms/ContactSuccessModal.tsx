"use client";

import { useEffect } from "react";
import { CONTACT_SUCCESS_MESSAGE } from "@/lib/enquiry";

type ContactSuccessModalProps = {
  isOpen: boolean;
  message?: string;
  onClose: () => void;
  autoCloseMs?: number;
};

export default function ContactSuccessModal({
  isOpen,
  message = CONTACT_SUCCESS_MESSAGE,
  onClose,
  autoCloseMs = 3200,
}: ContactSuccessModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const timer = autoCloseMs > 0 ? window.setTimeout(onClose, autoCloseMs) : null;
    return () => {
      document.removeEventListener("keydown", onKey);
      if (timer) window.clearTimeout(timer);
    };
  }, [isOpen, onClose, autoCloseMs]);

  if (!isOpen) return null;

  return (
    <div className="cs-backdrop" role="presentation" onClick={onClose}>
      <div
        className="cs-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-success-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="cs-close_btn" onClick={onClose} aria-label="Close">
          <span aria-hidden="true">×</span>
        </button>
        <div className="cs-icon" aria-hidden="true">
          <svg className="cs-check" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M5.5 12.5L10 17L18.5 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h2 id="contact-success-title" className="cs-title">
          THANK YOU
        </h2>
        <span className="cs-divider" aria-hidden="true" />
        <p className="cs-message">{message}</p>
      </div>
    </div>
  );
}
